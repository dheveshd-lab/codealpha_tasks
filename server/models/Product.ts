import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductDocument extends Document {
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
  specs: ProductSpec[];
  featured: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SpecSchema = new Schema<ProductSpec>(
  {
    label: { type: String, required: true, trim: true, maxlength: 60 },
    value: { type: String, required: true, trim: true, maxlength: 140 },
  },
  { _id: false }
);

const ProductSchema = new Schema<ProductDocument>(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: 60,
      index: true,
    },
    brand: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'ShopSphere Atelier',
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0.01, 'Price must be greater than zero'],
      max: [1000000, 'Price exceeds allowed range'],
    },
    stock: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Stock must be a whole number',
      },
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    shortDescription: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 2500,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    svgPlate: {
      type: String,
      trim: true,
      default: '',
    },
    finishOptions: {
      type: [String],
      default: () => ['Standard'],
    },
    specs: {
      type: [SpecSchema],
      default: () => [],
    },
    featured: {
      type: Boolean,
      default: false,
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

ProductSchema.index({ name: 'text', description: 'text', category: 'text', sku: 'text' });
ProductSchema.index({ active: 1, category: 1, price: 1 });

export const ProductModel: Model<ProductDocument> =
  mongoose.models.Product || mongoose.model<ProductDocument>('Product', ProductSchema);
