import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import type { AddressSubdoc } from './User.ts';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItemSubdoc {
  productId: Types.ObjectId;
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

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  updatedAt: Date;
}

export interface OrderDocument extends Document {
  orderNumber: string;
  userId: Types.ObjectId;
  customerName: string;
  customerEmail: string;
  items: OrderItemSubdoc[];
  shippingAddress: AddressSubdoc;
  paymentMethod: 'demo_card' | 'demo_cod';
  paymentStatus: 'demo_paid' | 'pending_cod' | 'voided';
  paymentReference: string;
  subtotal: number;
  shippingCost: number;
  tax: number;
  total: number;
  status: OrderStatus;
  statusHistory: OrderStatusEvent[];
  stockRestored: boolean;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema = new Schema<OrderItemSubdoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true },
    category: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    svgPlate: { type: String, default: '' },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    selectedFinish: { type: String, default: 'Standard' },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const ShippingSchema = new Schema<AddressSubdoc>(
  {
    fullName: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const StatusHistorySchema = new Schema<OrderStatusEvent>(
  {
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
      required: true,
    },
    note: { type: String, default: '' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const OrderSchema = new Schema<OrderDocument>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, trim: true, lowercase: true },
    items: { type: [OrderItemSchema], required: true },
    shippingAddress: { type: ShippingSchema, required: true },
    paymentMethod: {
      type: String,
      enum: ['demo_card', 'demo_cod'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['demo_paid', 'pending_cod', 'voided'],
      required: true,
    },
    paymentReference: { type: String, required: true },
    subtotal: { type: Number, required: true, min: 0 },
    shippingCost: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'confirmed',
      index: true,
    },
    statusHistory: { type: [StatusHistorySchema], default: () => [] },
    stockRestored: { type: Boolean, default: false },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

OrderSchema.index({ userId: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });

export const OrderModel: Model<OrderDocument> =
  mongoose.models.Order || mongoose.model<OrderDocument>('Order', OrderSchema);
