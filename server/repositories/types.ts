import type { OrderStatus } from '../models/Order.ts';

export interface AddressRecord {
  fullName: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'customer' | 'admin';
  phone: string;
  address: AddressRecord;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  phone: string;
  address: AddressRecord;
  createdAt: string;
}

export interface ProductSpecRecord {
  label: string;
  value: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  slug: string;
  category: string;
  brand: string;
  price: number;
  stock: number;
  sku: string;
  shortDescription: string;
  description: string;
  imageUrl: string;
  svgPlate: string;
  finishOptions: string[];
  specs: ProductSpecRecord[];
  featured: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItemRecord {
  productId: string;
  quantity: number;
  selectedFinish: string;
}

export interface CartRecord {
  userId: string;
  items: CartItemRecord[];
  updatedAt: string;
}

export interface OrderItemRecord {
  productId: string;
  name: string;
  sku: string;
  category: string;
  imageUrl: string;
  svgPlate: string;
  unitPrice: number;
  quantity: number;
  selectedFinish: string;
  lineTotal: number;
}

export interface OrderStatusEventRecord {
  status: OrderStatus;
  note: string;
  updatedAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  items: OrderItemRecord[];
  shippingAddress: AddressRecord;
  paymentMethod: 'demo_card' | 'demo_cod';
  paymentStatus: 'demo_paid' | 'pending_cod' | 'voided';
  paymentReference: string;
  subtotal: number;
  shippingCost: number;
  tax: number;
  total: number;
  status: OrderStatus;
  statusHistory: OrderStatusEventRecord[];
  stockRestored: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductQueryOptions {
  search?: string;
  category?: string;
  sort?: 'featured' | 'price_asc' | 'price_desc' | 'newest' | 'name_asc';
  inStockOnly?: boolean;
  includeInactive?: boolean;
}
