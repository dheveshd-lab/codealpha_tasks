import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface AddressSubdoc {
  fullName: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface UserDocument extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: 'customer' | 'admin';
  phone: string;
  address: AddressSubdoc;
  createdAt: Date;
  updatedAt: Date;
}

const AddressSchema = new Schema<AddressSubdoc>(
  {
    fullName: { type: String, trim: true, maxlength: 120, default: '' },
    street: { type: String, trim: true, maxlength: 200, default: '' },
    city: { type: String, trim: true, maxlength: 100, default: '' },
    state: { type: String, trim: true, maxlength: 100, default: '' },
    postalCode: { type: String, trim: true, maxlength: 30, default: '' },
    country: { type: String, trim: true, maxlength: 100, default: '' },
    phone: { type: String, trim: true, maxlength: 40, default: '' },
  },
  { _id: false }
);

const UserSchema = new Schema<UserDocument>(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name must be at most 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address format'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer',
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
      default: '',
    },
    address: {
      type: AddressSchema,
      default: () => ({
        fullName: '',
        street: '',
        city: '',
        state: '',
        postalCode: '',
        country: '',
        phone: '',
      }),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

UserSchema.index({ role: 1, createdAt: -1 });

export const UserModel: Model<UserDocument> =
  mongoose.models.User || mongoose.model<UserDocument>('User', UserSchema);
