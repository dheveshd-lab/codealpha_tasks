import { Router } from 'express';
import { getOrderById, listMyOrders, placeOrder } from '../controllers/orderController.ts';
import { requireAuth } from '../middleware/auth.ts';

const router = Router();

router.use(requireAuth);
router.post('/', placeOrder);
router.get('/', listMyOrders);
router.get('/:id', getOrderById);

export default router;
