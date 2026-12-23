import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import { store } from '../repositories/store.ts';
import { clearSessionCookie, setSessionCookie, signAuthToken } from '../middleware/auth.ts';
import { HttpError, safeEqualString, toPublicUser } from '../utils/helpers.ts';
import { adminSetupSchema, loginSchema, profileUpdateSchema, registerSchema } from '../utils/validation.ts';

let adminSetupLock = false;

export async function getAdminSetupStatus(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const adminClaimed = await store.hasAdminUser();
    res.json({
      envConfigured: env.hasEnvAdmin,
      adminClaimed,
      setupRequired: !env.hasEnvAdmin && !adminClaimed,
    });
  } catch (err) {
    next(err);
  }
}

export async function setupInitialAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (adminSetupLock) {
    next(new HttpError(409, 'Admin setup is currently in progress.'));
    return;
  }
  adminSetupLock = true;
  try {
    if (env.hasEnvAdmin) {
      throw new HttpError(403, 'Admin credentials are managed by environment variables.');
    }
    const alreadyExists = await store.hasAdminUser();
    if (alreadyExists) {
      throw new HttpError(403, 'An administrator account has already been configured.');
    }

    const data = adminSetupSchema.parse(req.body);
    const existingEmail = await store.findUserByEmail(data.email);
    if (existingEmail) {
      throw new HttpError(409, 'That email address is already registered. Please use a unique admin email.');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const admin = await store.createUser({
      name: data.name,
      email: data.email,
      passwordHash,
      role: 'admin',
    });

    const token = signAuthToken({
      sub: admin.id,
      role: 'admin',
      email: admin.email,
      name: admin.name,
      source: 'db',
    });
    setSessionCookie(res, token);

    res.status(201).json({
      message: 'Administrator account created.',
      token,
      user: toPublicUser(admin),
    });
  } catch (err) {
    next(err);
  } finally {
    adminSetupLock = false;
  }
}

export async function registerCustomer(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = registerSchema.parse(req.body);
    if (env.hasEnvAdmin && data.email === env.adminEmail) {
      throw new HttpError(409, 'That email address cannot be used for customer registration.');
    }

    const existing = await store.findUserByEmail(data.email);
    if (existing) {
      throw new HttpError(409, 'An account with that email address already exists.');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    // Role is always forced to 'customer' on public registration.
    const user = await store.createUser({
      name: data.name,
      email: data.email,
      passwordHash,
      role: 'customer',
    });

    const token = signAuthToken({
      sub: user.id,
      role: 'customer',
      email: user.email,
      name: user.name,
      source: 'db',
    });
    setSessionCookie(res, token);

    res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = loginSchema.parse(req.body);

    // Environment-configured admin credentials take precedence over any claimed fallback account.
    if (env.hasEnvAdmin && data.email === env.adminEmail) {
      if (!safeEqualString(data.password, env.adminPassword)) {
        throw new HttpError(401, 'Invalid email or password.');
      }
      const token = signAuthToken({
        sub: 'env-admin',
        role: 'admin',
        email: env.adminEmail,
        name: 'Store Administrator',
        source: 'env_admin',
      });
      setSessionCookie(res, token);
      res.json({
        message: 'Signed in as administrator.',
        token,
        user: {
          id: 'env-admin',
          name: 'Store Administrator',
          email: env.adminEmail,
          role: 'admin',
          phone: '',
          address: { fullName: '', street: '', city: '', state: '', postalCode: '', country: '', phone: '' },
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }

    const user = await store.findUserByEmail(data.email, true);
    if (!user || !user.passwordHash) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const validPassword = await bcrypt.compare(data.password, user.passwordHash);
    if (!validPassword) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const token = signAuthToken({
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      source: 'db',
    });
    setSessionCookie(res, token);

    res.json({
      message: 'Signed in successfully.',
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  clearSessionCookie(res);
  res.json({ message: 'Signed out successfully.' });
}

export async function getCurrentUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new HttpError(401, 'Not signed in.');
    }
    if (req.user.source === 'env_admin') {
      res.json({
        user: {
          id: 'env-admin',
          name: req.user.name,
          email: req.user.email,
          role: 'admin',
          phone: '',
          address: { fullName: '', street: '', city: '', state: '', postalCode: '', country: '', phone: '' },
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }

    const user = await store.findUserById(req.user.id);
    if (!user) {
      throw new HttpError(401, 'Account not found.');
    }
    res.json({ user: toPublicUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new HttpError(401, 'Authentication required.');
    if (req.user.source === 'env_admin') {
      throw new HttpError(400, 'Environment-managed admin profile cannot be modified in app.');
    }

    const data = profileUpdateSchema.parse(req.body);
    const updated = await store.updateUserProfile(req.user.id, {
      name: data.name,
      phone: data.phone,
      address: data.address,
    });
    if (!updated) {
      throw new HttpError(404, 'Account not found.');
    }
    res.json({
      message: 'Profile updated successfully.',
      user: toPublicUser(updated),
    });
  } catch (err) {
    next(err);
  }
}
