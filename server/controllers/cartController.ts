import type { NextFunction, Request, Response } from 'express';
import { store } from '../repositories/store.ts';
import { calculateTotals, HttpError, roundMoney } from '../utils/helpers.ts';
import { cartAddSchema, cartUpdateSchema } from '../utils/validation.ts';

async function buildEnrichedCart(userId: string) {
  const cart = await store.getCart(userId);
  const validItems = [];
  let subtotal = 0;
  let itemCount = 0;
  let changed = false;

  for (const item of cart.items) {
    const product = await store.findProductByIdOrSlug(item.productId, false);
    if (!product) {
      changed = true;
      continue;
    }
    const clampedQty = product.stock > 0 ? Math.min(item.quantity, product.stock) : 0;
    const lineTotal = roundMoney(product.price * Math.max(clampedQty, 0));
    subtotal += lineTotal;
    itemCount += item.quantity;

    validItems.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      category: product.category,
      sku: product.sku,
      unitPrice: product.price,
      imageUrl: product.imageUrl,
      svgPlate: product.svgPlate,
      stock: product.stock,
      quantity: item.quantity,
      selectedFinish: item.selectedFinish,
      lineTotal: roundMoney(product.price * item.quantity),
      stockIssue:
        product.stock === 0
          ? 'Out of stock'
          : item.quantity > product.stock
            ? `Only ${product.stock} left in stock`
            : null,
    });
  }

  if (changed) {
    await store.saveCartItems(
      userId,
      validItems.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        selectedFinish: i.selectedFinish,
      }))
    );
  }

  const rawSubtotal = roundMoney(validItems.reduce((sum, i) => sum + i.lineTotal, 0));
  const totals = calculateTotals(rawSubtotal);
  const hasStockIssues = validItems.some((i) => Boolean(i.stockIssue));

  return {
    items: validItems,
    itemCount,
    hasStockIssues,
    ...totals,
  };
}

export async function getCart(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new HttpError(401, 'Please sign in to view your shopping bag.');
    const cart = await buildEnrichedCart(req.user.id);
    res.json({ cart });
  } catch (err) {
    next(err);
  }
}

export async function addCartItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new HttpError(401, 'Please sign in to add items to your bag.');
    const data = cartAddSchema.parse(req.body);
    const product = await store.findProductByIdOrSlug(data.productId, false);
    if (!product) {
      throw new HttpError(404, 'Product is unavailable.');
    }
    if (product.stock <= 0) {
      throw new HttpError(400, `${product.name} is currently out of stock.`);
    }

    const finish = product.finishOptions.includes(data.selectedFinish)
      ? data.selectedFinish
      : product.finishOptions[0] || 'Standard';

    const existingCart = await store.getCart(req.user.id);
    const nextItems = [...existingCart.items];
    const matchIndex = nextItems.findIndex(
      (i) => i.productId === product.id && i.selectedFinish === finish
    );

    const newQuantity =
      matchIndex >= 0 ? nextItems[matchIndex].quantity + data.quantity : data.quantity;

    if (newQuantity > product.stock) {
      throw new HttpError(
        400,
        `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} of ${product.name} available.`
      );
    }

    if (matchIndex >= 0) {
      nextItems[matchIndex] = { ...nextItems[matchIndex], quantity: newQuantity };
    } else {
      nextItems.push({ productId: product.id, quantity: newQuantity, selectedFinish: finish });
    }

    await store.saveCartItems(req.user.id, nextItems);
    const cart = await buildEnrichedCart(req.user.id);
    res.status(201).json({ message: `Added ${product.name} to bag.`, cart });
  } catch (err) {
    next(err);
  }
}

export async function updateCartItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new HttpError(401, 'Authentication required.');
    const productId = String(req.params.productId ?? '').trim();
    const data = cartUpdateSchema.parse(req.body);
    const finishQuery =
      typeof req.query.finish === 'string' && req.query.finish.trim()
        ? req.query.finish.trim()
        : data.selectedFinish;

    const product = await store.findProductByIdOrSlug(productId, false);
    if (!product) {
      throw new HttpError(404, 'Product not found.');
    }
    if (data.quantity > product.stock) {
      throw new HttpError(
        400,
        `Only ${product.stock} unit${product.stock === 1 ? '' : 's'} available in stock.`
      );
    }

    const existingCart = await store.getCart(req.user.id);
    const idx = existingCart.items.findIndex(
      (i) => i.productId === product.id && (!finishQuery || i.selectedFinish === finishQuery)
    );
    if (idx === -1) {
      throw new HttpError(404, 'Item not found in your bag.');
    }

    const nextItems = [...existingCart.items];
    nextItems[idx] = { ...nextItems[idx], quantity: data.quantity };
    await store.saveCartItems(req.user.id, nextItems);
    const cart = await buildEnrichedCart(req.user.id);
    res.json({ message: 'Bag quantity updated.', cart });
  } catch (err) {
    next(err);
  }
}

export async function removeCartItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new HttpError(401, 'Authentication required.');
    const productId = String(req.params.productId ?? '').trim();
    const finishQuery = typeof req.query.finish === 'string' ? req.query.finish.trim() : '';

    const existingCart = await store.getCart(req.user.id);
    const nextItems = existingCart.items.filter((i) => {
      if (i.productId !== productId) return true;
      if (finishQuery) return i.selectedFinish !== finishQuery;
      return false;
    });

    await store.saveCartItems(req.user.id, nextItems);
    const cart = await buildEnrichedCart(req.user.id);
    res.json({ message: 'Item removed from bag.', cart });
  } catch (err) {
    next(err);
  }
}

export async function clearCart(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new HttpError(401, 'Authentication required.');
    await store.saveCartItems(req.user.id, []);
    const cart = await buildEnrichedCart(req.user.id);
    res.json({ message: 'Bag cleared.', cart });
  } catch (err) {
    next(err);
  }
}
