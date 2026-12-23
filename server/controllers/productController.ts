import type { NextFunction, Request, Response } from 'express';
import { store } from '../repositories/store.ts';
import { HttpError } from '../utils/helpers.ts';
import { productCreateSchema, productUpdateSchema } from '../utils/validation.ts';

const ALLOWED_SORTS = new Set(['featured', 'price_asc', 'price_desc', 'newest', 'name_asc']);

export async function listProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : '';
    const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 60) : '';
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const sort = (ALLOWED_SORTS.has(rawSort) ? rawSort : 'featured') as
      | 'featured'
      | 'price_asc'
      | 'price_desc'
      | 'newest'
      | 'name_asc';
    const inStockOnly = req.query.inStock === 'true';

    const products = await store.listProducts({
      search,
      category,
      sort,
      inStockOnly,
      includeInactive: false,
    });
    res.json({ products, total: products.length });
  } catch (err) {
    next(err);
  }
}

export async function listCategories(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const categories = await store.listCategories();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
}

export async function getProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idOrSlug = String(req.params.idOrSlug ?? '').trim();
    if (!idOrSlug) throw new HttpError(400, 'Product identifier is required.');
    const product = await store.findProductByIdOrSlug(idOrSlug, false);
    if (!product) {
      throw new HttpError(404, 'Product not found.');
    }
    const relatedAll = await store.listProducts({ category: product.category, includeInactive: false });
    const related = relatedAll.filter((p) => p.id !== product.id).slice(0, 3);
    res.json({ product, related });
  } catch (err) {
    next(err);
  }
}

export async function adminListProducts(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const products = await store.listProducts({ includeInactive: true, sort: 'newest' });
    res.json({ products, total: products.length });
  } catch (err) {
    next(err);
  }
}

export async function createProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = productCreateSchema.parse(req.body);
    const duplicateSku = await store.findProductBySku(data.sku);
    if (duplicateSku) {
      throw new HttpError(409, `A product with SKU ${data.sku} already exists.`);
    }

    const product = await store.createProduct({
      name: data.name,
      category: data.category,
      brand: data.brand,
      price: data.price,
      stock: data.stock,
      sku: data.sku,
      shortDescription: data.shortDescription || data.description.slice(0, 140),
      description: data.description,
      imageUrl: data.imageUrl,
      svgPlate: data.imageUrl ? '' : data.svgPlate || 'minimal',
      finishOptions: data.finishOptions.length ? data.finishOptions : ['Standard'],
      specs: data.specs,
      featured: data.featured,
      active: data.active,
    });
    res.status(201).json({ message: 'Product added to catalog.', product });
  } catch (err) {
    next(err);
  }
}

export async function updateProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    const existing = await store.findProductByIdOrSlug(id, true);
    if (!existing) {
      throw new HttpError(404, 'Product not found.');
    }

    const data = productUpdateSchema.parse(req.body);
    if (data.sku && data.sku !== existing.sku) {
      const duplicateSku = await store.findProductBySku(data.sku);
      if (duplicateSku && duplicateSku.id !== existing.id) {
        throw new HttpError(409, `A product with SKU ${data.sku} already exists.`);
      }
    }

    const updated = await store.updateProduct(existing.id, data);
    if (!updated) {
      throw new HttpError(404, 'Product not found.');
    }
    res.json({ message: 'Product updated successfully.', product: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    const deleted = await store.deleteProduct(id);
    if (!deleted) {
      throw new HttpError(404, 'Product not found.');
    }
    res.json({ message: 'Product removed from catalog.' });
  } catch (err) {
    next(err);
  }
}

export async function uploadProductImage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.file) {
      throw new HttpError(400, 'Please choose an image file to upload.');
    }
    res.status(201).json({
      message: 'Image uploaded successfully.',
      imageUrl: `/uploads/${req.file.filename}`,
      filename: req.file.filename,
    });
  } catch (err) {
    next(err);
  }
}
