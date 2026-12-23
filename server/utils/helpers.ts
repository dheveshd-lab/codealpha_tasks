import crypto from 'node:crypto';
import type { PublicUser, UserRecord } from '../repositories/types.ts';

export function roundMoney(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || `item-${crypto.randomBytes(3).toString('hex')}`;
}

export function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randPart = crypto.randomInt(1000, 9999);
  return `SS-${datePart}-${randPart}`;
}

export function generateDemoPaymentRef(method: 'demo_card' | 'demo_cod'): string {
  const prefix = method === 'demo_card' ? 'DEMO-CARD' : 'DEMO-COD';
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function safeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    address: {
      fullName: user.address?.fullName || '',
      street: user.address?.street || '',
      city: user.address?.city || '',
      state: user.address?.state || '',
      postalCode: user.address?.postalCode || '',
      country: user.address?.country || '',
      phone: user.address?.phone || '',
    },
    createdAt: user.createdAt,
  };
}

export function calculateTotals(subtotal: number): {
  subtotal: number;
  shippingCost: number;
  tax: number;
  total: number;
  freeShippingThreshold: number;
} {
  const freeShippingThreshold = 150;
  const safeSubtotal = roundMoney(Math.max(0, subtotal));
  const shippingCost = safeSubtotal === 0 || safeSubtotal >= freeShippingThreshold ? 0 : 12;
  const tax = roundMoney(safeSubtotal * 0.08);
  const total = roundMoney(safeSubtotal + shippingCost + tax);
  return { subtotal: safeSubtotal, shippingCost, tax, total, freeShippingThreshold };
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export class HttpError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
