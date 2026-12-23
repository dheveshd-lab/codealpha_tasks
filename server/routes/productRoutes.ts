import { Router } from 'express';
import { getProduct, listCategories, listProducts } from '../controllers/productController.ts';

const router = Router();

router.get('/', listProducts);
router.get('/categories', listCategories);
router.get('/:idOrSlug', getProduct);

export default router;
