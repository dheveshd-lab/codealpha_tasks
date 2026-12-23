import { Router } from 'express';
import {
  getAdminSetupStatus,
  getCurrentUser,
  login,
  logout,
  registerCustomer,
  setupInitialAdmin,
  updateProfile,
} from '../controllers/authController.ts';
import { requireAuth } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';

const router = Router();
const authLimiter = createRateLimiter(30, 15 * 60 * 1000);

router.get('/admin/status', getAdminSetupStatus);
router.post('/admin/setup', authLimiter, setupInitialAdmin);
router.post('/register', authLimiter, registerCustomer);
router.post('/login', authLimiter, login);
router.post('/logout', logout);
router.get('/me', requireAuth, getCurrentUser);
router.put('/profile', requireAuth, updateProfile);

export default router;
