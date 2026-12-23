import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import { store } from '../repositories/store.ts';
import { HttpError } from '../utils/helpers.ts';

export const SESSION_COOKIE_NAME = 'shopsphere_session';

export interface AuthTokenPayload {
  sub: string;
  role: 'customer' | 'admin';
  email: string;
  name: string;
  source?: 'env_admin' | 'db';
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: 'customer' | 'admin';
        email: string;
        name: string;
        source: 'env_admin' | 'db';
      };
      authViaCookie?: boolean;
    }
  }
}

export function signAuthToken(payload: AuthTokenPayload): string {
  const options: jwt.SignOptions = { expiresIn: '7d' };
  return jwt.sign(payload, env.jwtSecret, options);
}

export function setSessionCookie(res: Response, token: string): void {
  const maxAge = 7 * 24 * 60 * 60;
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function parseCookieHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, viaCookie: false };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function verifyCsrfForCookieMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return true;

  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'ShopSphere') return true;

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, viaCookie } = extractToken(req);
    if (!token) {
      throw new HttpError(401, 'Authentication required. Please sign in to continue.');
    }

    if (viaCookie && !verifyCsrfForCookieMutation(req)) {
      throw new HttpError(403, 'Request origin verification failed.');
    }

    let payload: AuthTokenPayload;
    try {
      payload = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    } catch {
      throw new HttpError(401, 'Your session has expired. Please sign in again.');
    }

    if (payload.source === 'env_admin' && env.hasEnvAdmin && payload.email === env.adminEmail) {
      req.user = {
        id: 'env-admin',
        role: 'admin',
        email: env.adminEmail,
        name: payload.name || 'Store Administrator',
        source: 'env_admin',
      };
      req.authViaCookie = viaCookie;
      next();
      return;
    }

    const user = await store.findUserById(payload.sub);
    if (!user) {
      throw new HttpError(401, 'Account not found. Please sign in again.');
    }

    req.user = {
      id: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      source: 'db',
    };
    req.authViaCookie = viaCookie;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new HttpError(401, 'Authentication required.'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new HttpError(403, 'Administrator privileges are required for this action.'));
    return;
  }
  next();
}
