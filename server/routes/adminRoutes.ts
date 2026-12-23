import { Router } from 'express';
import {
  getAdminStats,
  listAllOrders,
  listCustomers,
  updateOrderStatus,
} from '../controllers/adminController.ts';
import {
  adminListProducts,
  createProduct,
  deleteProduct,
  updateProduct,
  uploadProductImage,
} from '../controllers/productController.ts';
import { requireAdmin, requireAuth } from '../middleware/auth.ts';
import { productImageUpload } from '../middleware/upload.ts';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', getAdminStats);
router.get('/customers', listCustomers);
router.get('/orders', listAllOrders);
router.patch('/orders/:id/status', updateOrderStatus);

router.get('/products', adminListProducts);
router.post('/products', createProduct);
router.put('/products/:id', updateProduct);
router.delete('/products/:id', deleteProduct);
router.post('/uploads', productImageUpload.single('image'), uploadProductImage);

export default router;
