import mongoose from 'mongoose';
import { env } from './env.ts';

export type StorageMode = 'mongodb' | 'file';

let activeStorageMode: StorageMode = 'file';
let mongoConnectionError: string | null = null;

interface NormalizedUriResult {
  uri: string;
  hints: string[];
}

function encodeComponentSafely(value: string): string {
  // Decode first only if cleanly percent-encoded, then re-encode consistently.
  try {
    const decoded = decodeURIComponent(value);
    return encodeURIComponent(decoded);
  } catch {
    return encodeURIComponent(value);
  }
}

function normalizeMongoUri(raw: string): NormalizedUriResult {
  const hints: string[] = [];
  let uri = raw.trim();

  // Strip accidental "MONGODB_URI=" prefix if the full .env line was pasted into Secrets
  if (/^MONGODB_URI\s*=/i.test(uri)) {
    uri = uri.replace(/^MONGODB_URI\s*=/i, '').trim();
    hints.push('Removed leading MONGODB_URI= prefix.');
  }

  // Strip accidental wrapping quotes
  if ((uri.startsWith('"') && uri.endsWith('"')) || (uri.startsWith("'") && uri.endsWith("'"))) {
    uri = uri.slice(1, -1).trim();
    hints.push('Removed wrapping quotes.');
  }

  const schemeMatch = uri.match(/^(mongodb(?:\+srv)?:\/\/)(.*)$/i);
  if (!schemeMatch) {
    return { uri, hints: ['Connection string must start with mongodb:// or mongodb+srv://.'] };
  }

  const scheme = schemeMatch[1];
  const rest = schemeMatch[2];
  const pathBoundaryIdx = rest.search(/[/?]/);
  const authority = pathBoundaryIdx === -1 ? rest : rest.slice(0, pathBoundaryIdx);
  const suffix = pathBoundaryIdx === -1 ? '' : rest.slice(pathBoundaryIdx);

  const lastAtIdx = authority.lastIndexOf('@');
  if (lastAtIdx === -1) {
    return { uri, hints };
  }

  const userinfo = authority.slice(0, lastAtIdx);
  const host = authority.slice(lastAtIdx + 1);
  const colonIdx = userinfo.indexOf(':');
  if (colonIdx === -1) {
    return { uri, hints };
  }

  const rawUser = userinfo.slice(0, colonIdx);
  const rawPass = userinfo.slice(colonIdx + 1);

  if ((rawUser.includes('<') && rawUser.includes('>')) || (rawPass.includes('<') && rawPass.includes('>'))) {
    hints.push('Angle brackets (< >) were detected in credentials — remove placeholder brackets around your Atlas username/password.');
  }

  const encodedUser = encodeComponentSafely(rawUser);
  const encodedPass = encodeComponentSafely(rawPass);
  if (encodedUser !== rawUser || encodedPass !== rawPass) {
    hints.push('URL-encoded special characters in database credentials.');
  }

  const normalized = `${scheme}${encodedUser}:${encodedPass}@${host}${suffix}`;
  return { uri: normalized, hints };
}

function buildAuthFailureMessage(rawMessage: string, hints: string[]): string {
  const isAuthError = /bad auth|authentication failed/i.test(rawMessage);
  if (!isAuthError) {
    return hints.length ? `${rawMessage} (${hints.join(' ')})` : rawMessage;
  }
  const baseHint =
    'Verify the MongoDB Atlas database user username & password under Security -> Database Access (not your Atlas account login), ensure the user has readWrite permissions, and remove any placeholder < > brackets.';
  return hints.length ? `${rawMessage}. ${hints.join(' ')} ${baseHint}` : `${rawMessage}. ${baseHint}`;
}

function unwrapPlaceholderBrackets(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith('<') && trimmed.endsWith('>') && trimmed.length > 2) {
    return trimmed.slice(1, -1);
  }
  return value;
}

function buildUnwrappedBracketUri(raw: string): string | null {
  let uri = raw.trim();
  if (/^MONGODB_URI\s*=/i.test(uri)) uri = uri.replace(/^MONGODB_URI\s*=/i, '').trim();
  if ((uri.startsWith('"') && uri.endsWith('"')) || (uri.startsWith("'") && uri.endsWith("'"))) {
    uri = uri.slice(1, -1).trim();
  }
  const schemeMatch = uri.match(/^(mongodb(?:\+srv)?:\/\/)(.*)$/i);
  if (!schemeMatch) return null;
  const scheme = schemeMatch[1];
  const rest = schemeMatch[2];
  const pathBoundaryIdx = rest.search(/[/?]/);
  const authority = pathBoundaryIdx === -1 ? rest : rest.slice(0, pathBoundaryIdx);
  const suffix = pathBoundaryIdx === -1 ? '' : rest.slice(pathBoundaryIdx);
  const lastAtIdx = authority.lastIndexOf('@');
  if (lastAtIdx === -1) return null;
  const userinfo = authority.slice(0, lastAtIdx);
  const host = authority.slice(lastAtIdx + 1);
  const colonIdx = userinfo.indexOf(':');
  if (colonIdx === -1) return null;

  const rawUser = userinfo.slice(0, colonIdx);
  const rawPass = userinfo.slice(colonIdx + 1);
  const cleanUser = unwrapPlaceholderBrackets(rawUser);
  const cleanPass = unwrapPlaceholderBrackets(rawPass);
  if (cleanUser === rawUser && cleanPass === rawPass) return null;

  return `${scheme}${encodeComponentSafely(cleanUser)}:${encodeComponentSafely(cleanPass)}@${host}${suffix}`;
}

export async function connectDatabase(): Promise<StorageMode> {
  if (!env.mongoUri) {
    activeStorageMode = 'file';
    mongoConnectionError = null;
    console.log(
      '[ShopSphere DB] MONGODB_URI is not configured — running with server-side persistent file store (data/shopsphere-store.json). Set MONGODB_URI to enable MongoDB/Mongoose.'
    );
    return activeStorageMode;
  }

  const { uri, hints } = normalizeMongoUri(env.mongoUri);

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      autoIndex: true,
    });
    activeStorageMode = 'mongodb';
    mongoConnectionError = null;
    console.log('[ShopSphere DB] Connected to MongoDB via Mongoose.');
    return activeStorageMode;
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : 'Unable to reach MongoDB server';

    // If auth failed and credentials were wrapped in Atlas template brackets (<user>/<pass>), retry once unwrapped.
    if (/bad auth|authentication failed/i.test(rawMessage)) {
      const unwrappedUri = buildUnwrappedBracketUri(env.mongoUri);
      if (unwrappedUri) {
        try {
          await mongoose.connect(unwrappedUri, {
            serverSelectionTimeoutMS: 8000,
            autoIndex: true,
          });
          activeStorageMode = 'mongodb';
          mongoConnectionError = null;
          console.log(
            '[ShopSphere DB] Connected to MongoDB via Mongoose after stripping placeholder angle brackets (< >) from MONGODB_URI. Please update the secret to remove < > permanently.'
          );
          return activeStorageMode;
        } catch {
          // Fall through and report clear diagnostic below
        }
      }
    }

    const note = buildAuthFailureMessage(rawMessage, hints);
    mongoConnectionError = note;
    activeStorageMode = 'file';
    console.warn(`[ShopSphere DB] MongoDB connection failed (${note}). Using server-side file store until MONGODB_URI credentials are updated.`);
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
