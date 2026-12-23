import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const rawPort = Number.parseInt(process.env.PORT ?? '3000', 10);
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 3000,
  appUrl: (process.env.APP_URL ?? '').trim(),
  mongoUri: (process.env.MONGODB_URI ?? '').trim(),
  jwtSecret: (process.env.JWT_SECRET ?? '').trim() || ephemeralJwtSecret,
  jwtExpiresIn: '7d',
  jwtUsingEphemeralSecret: !(process.env.JWT_SECRET ?? '').trim(),
  adminEmail: (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? '',
  hasEnvAdmin: Boolean((process.env.ADMIN_EMAIL ?? '').trim() && (process.env.ADMIN_PASSWORD ?? '')),
  corsOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
