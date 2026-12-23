import { z } from 'zod';
import { isSafeImageUrl } from './helpers.ts';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name').max(100),
  email: z.string().trim().email('Please enter a valid email address').max(160).toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(160).toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128),
});

export const adminSetupSchema = z.object({
  name: z.string().trim().min(2, 'Admin name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please enter a valid admin email').max(160).toLowerCase(),
  password: z
    .string()
    .min(10, 'Admin password must be at least 10 characters')
    .max(128),
});

export const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Recipient name is required').max(120),
  street: z.string().trim().min(4, 'Street address is required').max(200),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().min(2, 'State or region is required').max(100),
  postalCode: z.string().trim().min(3, 'Postal code is required').max(30),
  country: z.string().trim().min(2, 'Country is required').max(100),
  phone: z.string().trim().min(6, 'Contact phone is required').max(40),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: z.string().trim().max(40).optional().default(''),
  address: z
    .object({
      fullName: z.string().trim().max(120).optional().default(''),
      street: z.string().trim().max(200).optional().default(''),
      city: z.string().trim().max(100).optional().default(''),
      state: z.string().trim().max(100).optional().default(''),
      postalCode: z.string().trim().max(30).optional().default(''),
      country: z.string().trim().max(100).optional().default(''),
      phone: z.string().trim().max(40).optional().default(''),
    })
    .optional(),
});

const specSchema = z.object({
  label: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(140),
});

const safeImageSchema = z
  .string()
  .trim()
  .max(600)
  .optional()
  .default('')
  .refine((val) => isSafeImageUrl(val), 'Image URL must be an https/http URL or an uploaded asset path');

const allowedPlates = new Set(['', 'speaker', 'charger', 'tray', 'halo', 'minimal']);

export const productCreateSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(140),
  category: z.string().trim().min(2, 'Category is required').max(60),
  brand: z.string().trim().min(1).max(80).optional().default('ShopSphere Atelier'),
  price: z.coerce.number().finite().positive('Price must be greater than zero').max(1000000),
  stock: z.coerce.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative').max(100000),
  sku: z.string().trim().min(2, 'SKU is required').max(40).toUpperCase(),
  shortDescription: z.string().trim().max(240).optional().default(''),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2500),
  imageUrl: safeImageSchema,
  svgPlate: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((val) => allowedPlates.has(val), 'Invalid plate key'),
  finishOptions: z.array(z.string().trim().min(1).max(60)).max(8).optional().default(['Standard']),
  specs: z.array(specSchema).max(12).optional().default([]),
  featured: z.coerce.boolean().optional().default(false),
  active: z.coerce.boolean().optional().default(true),
});

export const productUpdateSchema = productCreateSchema.partial();

export const cartAddSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required').max(120),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
  selectedFinish: z.string().trim().min(1).max(60).optional().default('Standard'),
});

export const cartUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(99),
  selectedFinish: z.string().trim().min(1).max(60).optional(),
});

export const checkoutSchema = z.object({
  shippingAddress: addressSchema,
  paymentMethod: z.enum(['demo_card', 'demo_cod']),
  notes: z.string().trim().max(500).optional().default(''),
  demoCardLast4: z
    .string()
    .trim()
    .regex(/^\d{4}$/)
    .optional(),
});

export const orderStatusUpdateSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']),
  note: z.string().trim().max(240).optional().default(''),
});
