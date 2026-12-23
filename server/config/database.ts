import mongoose from 'mongoose';
import { env } from './env.ts';

export type StorageMode = 'mongodb' | 'file';

let activeStorageMode: StorageMode = 'file';
let mongoConnectionError: string | null = null;

export async function connectDatabase(): Promise<StorageMode> {
  if (!env.mongoUri) {
    activeStorageMode = 'file';
    mongoConnectionError = null;
    console.log(
      '[ShopSphere DB] MONGODB_URI is not configured — running with server-side persistent file store (data/shopsphere-store.json). Set MONGODB_URI to enable MongoDB/Mongoose.'
    );
    return activeStorageMode;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 6000,
      autoIndex: true,
    });
    activeStorageMode = 'mongodb';
    mongoConnectionError = null;
    console.log('[ShopSphere DB] Connected to MongoDB via Mongoose.');
    return activeStorageMode;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach MongoDB server';
    mongoConnectionError = message;
    activeStorageMode = 'file';
    console.warn(
      `[ShopSphere DB] MongoDB connection failed (${message}). Falling back to server-side file store until MongoDB is reachable.`
    );
    return activeStorageMode;
  }
}

export function getStorageMode(): StorageMode {
  return activeStorageMode;
}

export function getDatabaseHealth(): { mode: StorageMode; connected: boolean; note: string | null } {
  return {
    mode: activeStorageMode,
    connected: activeStorageMode === 'mongodb' ? mongoose.connection.readyState === 1 : true,
    note: mongoConnectionError,
  };
}
