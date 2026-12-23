import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface CartItemSubdoc {
  productId: Types.ObjectId;
  quantity: number;
  selectedFinish: string;
}

export interface CartDocument extends Document {
  userId: Types.ObjectId;
  items: CartItemSubdoc[];
  updatedAt: Date;
  createdAt: Date;
}

const CartItemSchema = new Schema<CartItemSubdoc>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      max: [99, 'Quantity cannot exceed 99 per line item'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a whole number',
      },
    },
    selectedFinish: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'Standard',
    },
  },
  { _id: false }
);

const CartSchema = new Schema<CartDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    items: {
      type: [CartItemSchema],
      default: () => [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const CartModel: Model<CartDocument> =
  mongoose.models.Cart || mongoose.model<CartDocument>('Cart', CartSchema);
