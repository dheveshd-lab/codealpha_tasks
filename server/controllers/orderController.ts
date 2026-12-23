import type { NextFunction, Request, Response } from 'express';
import { store } from '../repositories/store.ts';
import type { OrderItemRecord } from '../repositories/types.ts';
import {
  calculateTotals,
  generateDemoPaymentRef,
  generateOrderNumber,
  HttpError,
  roundMoney,
} from '../utils/helpers.ts';
import { checkoutSchema } from '../utils/validation.ts';

export async function placeOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new HttpError(401, 'Please sign in to place an order.');
    }

    const data = checkoutSchema.parse(req.body);
    const cart = await store.getCart(req.user.id);
    if (!cart.items.length) {
      throw new HttpError(400, 'Your shopping bag is empty.');
    }

    // Validate every product and compute totals exclusively on the server.
    const orderItems: OrderItemRecord[] = [];
    const reservedAdjustments: { productId: string; quantity: number }[] = [];

    for (const cartItem of cart.items) {
      const product = await store.findProductByIdOrSlug(cartItem.productId, false);
      if (!product) {
        throw new HttpError(400, 'One or more items in your bag are no longer available.');
      }
      if (product.stock < cartItem.quantity) {
        throw new HttpError(
          400,
          `Insufficient stock for ${product.name}. Only ${product.stock} left.`
        );
      }
      orderItems.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category,
        imageUrl: product.imageUrl,
        svgPlate: product.svgPlate,
        unitPrice: product.price,
        quantity: cartItem.quantity,
        selectedFinish: cartItem.selectedFinish,
        lineTotal: roundMoney(product.price * cartItem.quantity),
      });
    }

    // Atomically decrement stock with rollback if any concurrent reservation fails.
    for (const item of orderItems) {
      const ok = await store.adjustStockAtomically(item.productId, -item.quantity);
      if (!ok) {
        for (const prev of reservedAdjustments) {
          await store.adjustStockAtomically(prev.productId, prev.quantity);
        }
        throw new HttpError(
          409,
          `Stock changed while placing your order for ${item.name}. Please review your bag.`
        );
      }
      reservedAdjustments.push({ productId: item.productId, quantity: item.quantity });
    }

    const subtotal = roundMoney(orderItems.reduce((sum, i) => sum + i.lineTotal, 0));
    const totals = calculateTotals(subtotal);
    const now = new Date().toISOString();
    const isDemoCard = data.paymentMethod === 'demo_card';

    const order = await store.createOrder({
      orderNumber: generateOrderNumber(),
      userId: req.user.id,
      customerName: data.shippingAddress.fullName || req.user.name,
      customerEmail: req.user.email,
      items: orderItems,
      shippingAddress: data.shippingAddress,
      paymentMethod: data.paymentMethod,
      paymentStatus: isDemoCard ? 'demo_paid' : 'pending_cod',
      paymentReference: generateDemoPaymentRef(data.paymentMethod),
      subtotal: totals.subtotal,
      shippingCost: totals.shippingCost,
      tax: totals.tax,
      total: totals.total,
      status: isDemoCard ? 'confirmed' : 'pending',
      statusHistory: [
        {
          status: isDemoCard ? 'confirmed' : 'pending',
          note: isDemoCard
            ? `Order confirmed via demo card payment${data.demoCardLast4 ? ` ending in ${data.demoCardLast4}` : ''}. No real charge was made.`
            : 'Order placed with Demo Cash on Delivery. Verification scheduled prior to dispatch.',
          updatedAt: now,
        },
      ],
      stockRestored: false,
      notes: data.notes,
    });

    await store.saveCartItems(req.user.id, []);

    res.status(201).json({
      message: 'Order placed successfully.',
      order,
    });
  } catch (err) {
    next(err);
  }
}

export async function listMyOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new HttpError(401, 'Authentication required.');
    const orders = await store.listOrdersByUser(req.user.id);
    res.json({ orders });
  } catch (err) {
    next(err);
  }
}

export async function getOrderById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new HttpError(401, 'Authentication required.');
    const id = String(req.params.id ?? '').trim();
    const order = await store.findOrderById(id);
    if (!order) {
      throw new HttpError(404, 'Order not found.');
    }
    if (order.userId !== req.user.id && req.user.role !== 'admin') {
      throw new HttpError(403, 'You do not have permission to view this order.');
    }
    res.json({ order });
  } catch (err) {
    next(err);
  }
}
