import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { getStorageMode } from '../config/database.ts';
import { UserModel } from '../models/User.ts';
import { ProductModel } from '../models/Product.ts';
import { CartModel } from '../models/Cart.ts';
import { OrderModel, type OrderStatus } from '../models/Order.ts';
import { SEED_PRODUCTS } from './seedData.ts';
import { escapeRegex, roundMoney, slugify } from '../utils/helpers.ts';
import type {
  CartItemRecord,
  CartRecord,
  OrderRecord,
  ProductQueryOptions,
  ProductRecord,
  UserRecord,
} from './types.ts';

interface FileDatabaseState {
  users: UserRecord[];
  products: ProductRecord[];
  carts: CartRecord[];
  orders: OrderRecord[];
  meta: {
    seededProducts: boolean;
    version: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'shopsphere-store.json');

let fileCache: FileDatabaseState | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function createId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function defaultState(): FileDatabaseState {
  return {
    users: [],
    products: [],
    carts: [],
    orders: [],
    meta: { seededProducts: false, version: 1 },
  };
}

async function ensureFileLoaded(): Promise<FileDatabaseState> {
  if (fileCache) return fileCache;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<FileDatabaseState>;
    fileCache = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      carts: Array.isArray(parsed.carts) ? parsed.carts : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      meta: parsed.meta ?? { seededProducts: false, version: 1 },
    };
  } catch {
    fileCache = defaultState();
  }
  return fileCache;
}

async function persistFile(state: FileDatabaseState): Promise<void> {
  const snapshot = JSON.stringify(state, null, 2);
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpFile = `${DATA_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpFile, snapshot, 'utf8');
    await fs.rename(tmpFile, DATA_FILE);
  });
  await writeQueue;
}

function mapMongoUser(doc: any): UserRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash ?? '',
    role: doc.role,
    phone: doc.phone ?? '',
    address: {
      fullName: doc.address?.fullName ?? '',
      street: doc.address?.street ?? '',
      city: doc.address?.city ?? '',
      state: doc.address?.state ?? '',
      postalCode: doc.address?.postalCode ?? '',
      country: doc.address?.country ?? '',
      phone: doc.address?.phone ?? '',
    },
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function mapMongoProduct(doc: any): ProductRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    category: doc.category,
    brand: doc.brand ?? 'ShopSphere Atelier',
    price: roundMoney(doc.price),
    stock: doc.stock,
    sku: doc.sku,
    shortDescription: doc.shortDescription ?? '',
    description: doc.description,
    imageUrl: doc.imageUrl ?? '',
    svgPlate: doc.svgPlate ?? '',
    finishOptions: Array.isArray(doc.finishOptions) && doc.finishOptions.length ? doc.finishOptions : ['Standard'],
    specs: Array.isArray(doc.specs) ? doc.specs.map((s: any) => ({ label: s.label, value: s.value })) : [],
    featured: Boolean(doc.featured),
    active: doc.active !== false,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function mapMongoOrder(doc: any): OrderRecord {
  return {
    id: String(doc._id),
    orderNumber: doc.orderNumber,
    userId: String(doc.userId),
    customerName: doc.customerName,
    customerEmail: doc.customerEmail,
    items: (doc.items ?? []).map((item: any) => ({
      productId: String(item.productId),
      name: item.name,
      sku: item.sku,
      category: item.category ?? '',
      imageUrl: item.imageUrl ?? '',
      svgPlate: item.svgPlate ?? '',
      unitPrice: roundMoney(item.unitPrice),
      quantity: item.quantity,
      selectedFinish: item.selectedFinish ?? 'Standard',
      lineTotal: roundMoney(item.lineTotal),
    })),
    shippingAddress: {
      fullName: doc.shippingAddress?.fullName ?? '',
      street: doc.shippingAddress?.street ?? '',
      city: doc.shippingAddress?.city ?? '',
      state: doc.shippingAddress?.state ?? '',
      postalCode: doc.shippingAddress?.postalCode ?? '',
      country: doc.shippingAddress?.country ?? '',
      phone: doc.shippingAddress?.phone ?? '',
    },
    paymentMethod: doc.paymentMethod,
    paymentStatus: doc.paymentStatus,
    paymentReference: doc.paymentReference,
    subtotal: roundMoney(doc.subtotal),
    shippingCost: roundMoney(doc.shippingCost),
    tax: roundMoney(doc.tax),
    total: roundMoney(doc.total),
    status: doc.status as OrderStatus,
    statusHistory: (doc.statusHistory ?? []).map((h: any) => ({
      status: h.status as OrderStatus,
      note: h.note ?? '',
      updatedAt: h.updatedAt ? new Date(h.updatedAt).toISOString() : new Date().toISOString(),
    })),
    stockRestored: Boolean(doc.stockRestored),
    notes: doc.notes ?? '',
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function isObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

export async function initializeStoreSeed(): Promise<void> {
  if (getStorageMode() === 'mongodb') {
    const count = await ProductModel.countDocuments();
    if (count === 0) {
      await ProductModel.insertMany(
        SEED_PRODUCTS.map((p) => ({
          ...p,
          createdAt: new Date(p.createdAt),
          updatedAt: new Date(p.updatedAt),
        }))
      );
      console.log(`[ShopSphere DB] Seeded ${SEED_PRODUCTS.length} flagship products into MongoDB.`);
    }
    return;
  }

  const state = await ensureFileLoaded();
  if (!state.meta.seededProducts && state.products.length === 0) {
    state.products = SEED_PRODUCTS.map((p) => ({
      ...p,
      id: createId(),
    }));
    state.meta.seededProducts = true;
    await persistFile(state);
    console.log(`[ShopSphere DB] Seeded ${state.products.length} flagship products into persistent file store.`);
  }
}

export const store = {
  // ---------------- USERS ----------------
  async findUserByEmail(email: string, includePassword = false): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (getStorageMode() === 'mongodb') {
      const q = UserModel.findOne({ email: normalized });
      if (includePassword) q.select('+passwordHash');
      const doc = await q.lean();
      return doc ? mapMongoUser(doc) : null;
    }
    const state = await ensureFileLoaded();
    const found = state.users.find((u) => u.email === normalized);
    return found ? structuredClone(found) : null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(id)) return null;
      const doc = await UserModel.findById(id).lean();
      return doc ? mapMongoUser(doc) : null;
    }
    const state = await ensureFileLoaded();
    const found = state.users.find((u) => u.id === id);
    return found ? structuredClone(found) : null;
  },

  async hasAdminUser(): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      const exists = await UserModel.exists({ role: 'admin' });
      return Boolean(exists);
    }
    const state = await ensureFileLoaded();
    return state.users.some((u) => u.role === 'admin');
  },

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: 'customer' | 'admin';
  }): Promise<UserRecord> {
    const now = new Date().toISOString();
    if (getStorageMode() === 'mongodb') {
      const doc = await UserModel.create({
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash,
        role: input.role,
        phone: '',
        address: {
          fullName: '',
          street: '',
          city: '',
          state: '',
          postalCode: '',
          country: '',
          phone: '',
        },
      });
      return mapMongoUser(doc.toObject());
    }
    const state = await ensureFileLoaded();
    const user: UserRecord = {
      id: createId(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      role: input.role,
      phone: '',
      address: {
        fullName: '',
        street: '',
        city: '',
        state: '',
        postalCode: '',
        country: '',
        phone: '',
      },
      createdAt: now,
      updatedAt: now,
    };
    state.users.push(user);
    await persistFile(state);
    return structuredClone(user);
  },

  async updateUserProfile(
    id: string,
    patch: { name: string; phone?: string; address?: Partial<UserRecord['address']> }
  ): Promise<UserRecord | null> {
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(id)) return null;
      const existing = await UserModel.findById(id);
      if (!existing) return null;
      existing.name = patch.name;
      if (patch.phone !== undefined) existing.phone = patch.phone;
      if (patch.address) {
        existing.address = {
          fullName: patch.address.fullName ?? existing.address.fullName ?? '',
          street: patch.address.street ?? existing.address.street ?? '',
          city: patch.address.city ?? existing.address.city ?? '',
          state: patch.address.state ?? existing.address.state ?? '',
          postalCode: patch.address.postalCode ?? existing.address.postalCode ?? '',
          country: patch.address.country ?? existing.address.country ?? '',
          phone: patch.address.phone ?? existing.address.phone ?? '',
        };
      }
      await existing.save();
      return mapMongoUser(existing.toObject());
    }

    const state = await ensureFileLoaded();
    const user = state.users.find((u) => u.id === id);
    if (!user) return null;
    user.name = patch.name;
    if (patch.phone !== undefined) user.phone = patch.phone;
    if (patch.address) {
      user.address = {
        fullName: patch.address.fullName ?? user.address.fullName ?? '',
        street: patch.address.street ?? user.address.street ?? '',
        city: patch.address.city ?? user.address.city ?? '',
        state: patch.address.state ?? user.address.state ?? '',
        postalCode: patch.address.postalCode ?? user.address.postalCode ?? '',
        country: patch.address.country ?? user.address.country ?? '',
        phone: patch.address.phone ?? user.address.phone ?? '',
      };
    }
    user.updatedAt = new Date().toISOString();
    await persistFile(state);
    return structuredClone(user);
  },

  async listCustomers(): Promise<UserRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await UserModel.find({ role: 'customer' }).sort({ createdAt: -1 }).lean();
      return docs.map(mapMongoUser);
    }
    const state = await ensureFileLoaded();
    return state.users
      .filter((u) => u.role === 'customer')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => structuredClone(u));
  },

  // ---------------- PRODUCTS ----------------
  async listProducts(options: ProductQueryOptions = {}): Promise<ProductRecord[]> {
    const search = (options.search ?? '').trim();
    const category = (options.category ?? '').trim();
    const sort = options.sort ?? 'featured';

    if (getStorageMode() === 'mongodb') {
      const filter: Record<string, any> = {};
      if (!options.includeInactive) filter.active = true;
      if (category && category.toLowerCase() !== 'all') {
        filter.category = new RegExp(`^${escapeRegex(category)}$`, 'i');
      }
      if (options.inStockOnly) filter.stock = { $gt: 0 };
      if (search) {
        const re = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ name: re }, { description: re }, { shortDescription: re }, { category: re }, { sku: re }];
      }

      const sortSpec: Record<string, 1 | -1> =
        sort === 'price_asc'
          ? { price: 1 }
          : sort === 'price_desc'
            ? { price: -1 }
            : sort === 'newest'
              ? { createdAt: -1 }
              : sort === 'name_asc'
                ? { name: 1 }
                : { featured: -1, createdAt: -1 };

      const docs = await ProductModel.find(filter).sort(sortSpec).lean();
      return docs.map(mapMongoProduct);
    }

    const state = await ensureFileLoaded();
    let list = state.products.filter((p) => (options.includeInactive ? true : p.active));
    if (category && category.toLowerCase() !== 'all') {
      const catLower = category.toLowerCase();
      list = list.filter((p) => p.category.toLowerCase() === catLower);
    }
    if (options.inStockOnly) {
      list = list.filter((p) => p.stock > 0);
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      );
    }

    list = [...list];
    list.sort((a, b) => {
      if (sort === 'price_asc') return a.price - b.price;
      if (sort === 'price_desc') return b.price - a.price;
      if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
      if (sort === 'name_asc') return a.name.localeCompare(b.name);
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.sku.localeCompare(b.sku);
    });
    return list.map((p) => structuredClone(p));
  },

  async findProductByIdOrSlug(idOrSlug: string, includeInactive = false): Promise<ProductRecord | null> {
    if (getStorageMode() === 'mongodb') {
      const filter: Record<string, any> = includeInactive ? {} : { active: true };
      const doc = isObjectId(idOrSlug)
        ? await ProductModel.findOne({ _id: idOrSlug, ...filter }).lean()
        : await ProductModel.findOne({ slug: idOrSlug.toLowerCase(), ...filter }).lean();
      return doc ? mapMongoProduct(doc) : null;
    }

    const state = await ensureFileLoaded();
    const found = state.products.find(
      (p) =>
        (p.id === idOrSlug || p.slug === idOrSlug.toLowerCase()) && (includeInactive ? true : p.active)
    );
    return found ? structuredClone(found) : null;
  },

  async findProductBySku(sku: string): Promise<ProductRecord | null> {
    const normalized = sku.trim().toUpperCase();
    if (getStorageMode() === 'mongodb') {
      const doc = await ProductModel.findOne({ sku: normalized }).lean();
      return doc ? mapMongoProduct(doc) : null;
    }
    const state = await ensureFileLoaded();
    const found = state.products.find((p) => p.sku.toUpperCase() === normalized);
    return found ? structuredClone(found) : null;
  },

  async createProduct(
    input: Omit<ProductRecord, 'id' | 'slug' | 'createdAt' | 'updatedAt'>
  ): Promise<ProductRecord> {
    const now = new Date().toISOString();
    let slug = slugify(input.name);
    if (getStorageMode() === 'mongodb') {
      const existingSlug = await ProductModel.exists({ slug });
      if (existingSlug) slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
      const doc = await ProductModel.create({
        ...input,
        price: roundMoney(input.price),
        slug,
      });
      return mapMongoProduct(doc.toObject());
    }

    const state = await ensureFileLoaded();
    if (state.products.some((p) => p.slug === slug)) {
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }
    const record: ProductRecord = {
      ...input,
      id: createId(),
      slug,
      price: roundMoney(input.price),
      createdAt: now,
      updatedAt: now,
    };
    state.products.push(record);
    await persistFile(state);
    return structuredClone(record);
  },

  async updateProduct(
    id: string,
    patch: Partial<Omit<ProductRecord, 'id' | 'slug' | 'createdAt' | 'updatedAt'>>
  ): Promise<ProductRecord | null> {
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(id)) return null;
      const update: Record<string, any> = { ...patch };
      if (patch.price !== undefined) update.price = roundMoney(patch.price);
      const doc = await ProductModel.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true }).lean();
      return doc ? mapMongoProduct(doc) : null;
    }

    const state = await ensureFileLoaded();
    const product = state.products.find((p) => p.id === id);
    if (!product) return null;
    Object.assign(product, patch);
    if (patch.price !== undefined) product.price = roundMoney(patch.price);
    product.updatedAt = new Date().toISOString();
    await persistFile(state);
    return structuredClone(product);
  },

  async deleteProduct(id: string): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(id)) return false;
      const deleted = await ProductModel.findByIdAndDelete(id).lean();
      if (deleted) {
        await CartModel.updateMany({}, { $pull: { items: { productId: id } } });
      }
      return Boolean(deleted);
    }

    const state = await ensureFileLoaded();
    const idx = state.products.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    state.products.splice(idx, 1);
    for (const cart of state.carts) {
      cart.items = cart.items.filter((i) => i.productId !== id);
    }
    await persistFile(state);
    return true;
  },

  async listCategories(): Promise<{ name: string; count: number }[]> {
    const products = await this.listProducts({ includeInactive: false });
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.category, (map.get(p.category) ?? 0) + 1);
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  },

  // ---------------- CARTS ----------------
  async getCart(userId: string): Promise<CartRecord> {
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(userId)) {
        return { userId, items: [], updatedAt: new Date().toISOString() };
      }
      const doc = await CartModel.findOne({ userId }).lean();
      if (!doc) return { userId, items: [], updatedAt: new Date().toISOString() };
      return {
        userId: String(doc.userId),
        items: (doc.items ?? []).map((item: any) => ({
          productId: String(item.productId),
          quantity: item.quantity,
          selectedFinish: item.selectedFinish ?? 'Standard',
        })),
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
      };
    }

    const state = await ensureFileLoaded();
    const found = state.carts.find((c) => c.userId === userId);
    if (!found) return { userId, items: [], updatedAt: new Date().toISOString() };
    return structuredClone(found);
  },

  async saveCartItems(userId: string, items: CartItemRecord[]): Promise<CartRecord> {
    const now = new Date().toISOString();
    if (getStorageMode() === 'mongodb') {
      const doc = await CartModel.findOneAndUpdate(
        { userId },
        {
          $set: {
            items: items.map((i) => ({
              productId: new mongoose.Types.ObjectId(i.productId),
              quantity: i.quantity,
              selectedFinish: i.selectedFinish,
            })),
          },
        },
        { upsert: true, new: true, runValidators: true }
      ).lean();
      return {
        userId: String(doc!.userId),
        items: (doc!.items ?? []).map((item: any) => ({
          productId: String(item.productId),
          quantity: item.quantity,
          selectedFinish: item.selectedFinish ?? 'Standard',
        })),
        updatedAt: doc!.updatedAt ? new Date(doc!.updatedAt).toISOString() : now,
      };
    }

    const state = await ensureFileLoaded();
    const existing = state.carts.find((c) => c.userId === userId);
    if (existing) {
      existing.items = items;
      existing.updatedAt = now;
    } else {
      state.carts.push({ userId, items, updatedAt: now });
    }
    await persistFile(state);
    return { userId, items: structuredClone(items), updatedAt: now };
  },

  // ---------------- ORDERS & STOCK ----------------
  async adjustStockAtomically(productId: string, delta: number): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(productId)) return false;
      const filter: Record<string, any> = { _id: productId };
      if (delta < 0) filter.stock = { $gte: Math.abs(delta) };
      const updated = await ProductModel.findOneAndUpdate(filter, { $inc: { stock: delta } }, { new: true });
      return Boolean(updated);
    }

    const state = await ensureFileLoaded();
    const product = state.products.find((p) => p.id === productId);
    if (!product) return false;
    if (product.stock + delta < 0) return false;
    product.stock += delta;
    product.updatedAt = new Date().toISOString();
    await persistFile(state);
    return true;
  },

  async createOrder(
    input: Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<OrderRecord> {
    const now = new Date().toISOString();
    if (getStorageMode() === 'mongodb') {
      const doc = await OrderModel.create({
        ...input,
        userId: new mongoose.Types.ObjectId(input.userId),
        items: input.items.map((item) => ({
          ...item,
          productId: new mongoose.Types.ObjectId(item.productId),
        })),
        statusHistory: input.statusHistory.map((h) => ({
          status: h.status,
          note: h.note,
          updatedAt: new Date(h.updatedAt),
        })),
      });
      return mapMongoOrder(doc.toObject());
    }

    const state = await ensureFileLoaded();
    const order: OrderRecord = {
      ...input,
      id: createId(),
      createdAt: now,
      updatedAt: now,
    };
    state.orders.unshift(order);
    await persistFile(state);
    return structuredClone(order);
  },

  async listOrdersByUser(userId: string): Promise<OrderRecord[]> {
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(userId)) return [];
      const docs = await OrderModel.find({ userId }).sort({ createdAt: -1 }).lean();
      return docs.map(mapMongoOrder);
    }
    const state = await ensureFileLoaded();
    return state.orders
      .filter((o) => o.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => structuredClone(o));
  },

  async listAllOrders(status?: string): Promise<OrderRecord[]> {
    const cleanStatus = (status ?? '').trim().toLowerCase();
    if (getStorageMode() === 'mongodb') {
      const filter: Record<string, any> = {};
      if (cleanStatus && cleanStatus !== 'all') filter.status = cleanStatus;
      const docs = await OrderModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map(mapMongoOrder);
    }
    const state = await ensureFileLoaded();
    return state.orders
      .filter((o) => (!cleanStatus || cleanStatus === 'all' ? true : o.status === cleanStatus))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => structuredClone(o));
  },

  async findOrderById(id: string): Promise<OrderRecord | null> {
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(id)) return null;
      const doc = await OrderModel.findById(id).lean();
      return doc ? mapMongoOrder(doc) : null;
    }
    const state = await ensureFileLoaded();
    const found = state.orders.find((o) => o.id === id);
    return found ? structuredClone(found) : null;
  },

  async updateOrderStatus(
    id: string,
    status: OrderStatus,
    note: string,
    stockRestored?: boolean,
    paymentStatus?: OrderRecord['paymentStatus']
  ): Promise<OrderRecord | null> {
    const now = new Date().toISOString();
    if (getStorageMode() === 'mongodb') {
      if (!isObjectId(id)) return null;
      const updateSet: Record<string, any> = { status };
      if (stockRestored !== undefined) updateSet.stockRestored = stockRestored;
      if (paymentStatus !== undefined) updateSet.paymentStatus = paymentStatus;
      const doc = await OrderModel.findByIdAndUpdate(
        id,
        {
          $set: updateSet,
          $push: { statusHistory: { status, note, updatedAt: new Date(now) } },
        },
        { new: true }
      ).lean();
      return doc ? mapMongoOrder(doc) : null;
    }

    const state = await ensureFileLoaded();
    const order = state.orders.find((o) => o.id === id);
    if (!order) return null;
    order.status = status;
    if (stockRestored !== undefined) order.stockRestored = stockRestored;
    if (paymentStatus !== undefined) order.paymentStatus = paymentStatus;
    order.statusHistory.push({ status, note, updatedAt: now });
    order.updatedAt = now;
    await persistFile(state);
    return structuredClone(order);
  },
};
