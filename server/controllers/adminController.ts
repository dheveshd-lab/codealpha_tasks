import type { NextFunction, Request, Response } from 'express';
import { getDatabaseHealth } from '../config/database.ts';
import { store } from '../repositories/store.ts';
import { HttpError, roundMoney, toPublicUser } from '../utils/helpers.ts';
import { orderStatusUpdateSchema } from '../utils/validation.ts';

export async function getAdminStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const [products, orders, customers] = await Promise.all([
      store.listProducts({ includeInactive: true }),
      store.listAllOrders(),
      store.listCustomers(),
    ]);

    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = roundMoney(activeOrders.reduce((sum, o) => sum + o.total, 0));
    const avgOrderValue = activeOrders.length ? roundMoney(totalRevenue / activeOrders.length) : 0;
    const lowStockProducts = products.filter((p) => p.active && p.stock <= 5);
    const outOfStockProducts = products.filter((p) => p.active && p.stock === 0);

    const statusCounts = {
      pending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const order of orders) {
      if (order.status in statusCounts) {
        statusCounts[order.status] += 1;
      }
    }

    // Revenue by category from active orders
    const categoryTotals = new Map<string, number>();
    for (const order of activeOrders) {
      for (const item of order.items) {
        const key = item.category || 'Other';
        categoryTotals.set(key, roundMoney((categoryTotals.get(key) ?? 0) + item.lineTotal));
      }
    }
    const revenueByCategory = [...categoryTotals.entries()]
      .map(([category, revenue]) => ({ category, revenue }))
      .sort((a, b) => b.revenue - a.revenue);

    // Recent 7 days revenue timeline
    const today = new Date();
    const dailyMap = new Map<string, number>();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      dailyMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const order of activeOrders) {
      const dayKey = order.createdAt.slice(0, 10);
      if (dailyMap.has(dayKey)) {
        dailyMap.set(dayKey, roundMoney((dailyMap.get(dayKey) ?? 0) + order.total));
      }
    }
    const revenueTimeline = [...dailyMap.entries()].map(([date, revenue]) => ({ date, revenue }));

    res.json({
      stats: {
        totalRevenue,
        avgOrderValue,
        totalOrders: orders.length,
        activeOrders: activeOrders.length,
        totalProducts: products.length,
        activeProducts: products.filter((p) => p.active).length,
        totalCustomers: customers.length,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        statusCounts,
        revenueByCategory,
        revenueTimeline,
        lowStockItems: lowStockProducts.map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          stock: p.stock,
        })),
        database: getDatabaseHealth(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listCustomers(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const [customers, orders] = await Promise.all([store.listCustomers(), store.listAllOrders()]);
    const orderStats = new Map<string, { count: number; totalSpent: number; lastOrderAt: string | null }>();

    for (const order of orders) {
      const current = orderStats.get(order.userId) ?? { count: 0, totalSpent: 0, lastOrderAt: null };
      current.count += 1;
      if (order.status !== 'cancelled') {
        current.totalSpent = roundMoney(current.totalSpent + order.total);
      }
      if (!current.lastOrderAt || order.createdAt > current.lastOrderAt) {
        current.lastOrderAt = order.createdAt;
      }
      orderStats.set(order.userId, current);
    }

    const enriched = customers.map((customer) => {
      const summary = orderStats.get(customer.id) ?? { count: 0, totalSpent: 0, lastOrderAt: null };
      return {
        ...toPublicUser(customer),
        orderCount: summary.count,
        totalSpent: summary.totalSpent,
        lastOrderAt: summary.lastOrderAt,
      };
    });

    res.json({ customers: enriched });
  } catch (err) {
    next(err);
  }
}

export async function listAllOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const orders = await store.listAllOrders(status);
    res.json({ orders });
  } catch (err) {
    next(err);
  }
}

export async function updateOrderStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    const data = orderStatusUpdateSchema.parse(req.body);
    const order = await store.findOrderById(id);
    if (!order) {
      throw new HttpError(404, 'Order not found.');
    }

    let stockRestored = order.stockRestored;
    let paymentStatus = order.paymentStatus;

    // Restore inventory once when cancelling an active order
    if (data.status === 'cancelled' && !order.stockRestored) {
      for (const item of order.items) {
        await store.adjustStockAtomically(item.productId, item.quantity);
      }
      stockRestored = true;
      paymentStatus = 'voided';
    } else if (data.status === 'delivered' && order.paymentMethod === 'demo_cod') {
      paymentStatus = 'demo_paid';
    }

    const defaultNote =
      data.status === 'cancelled'
        ? 'Order cancelled by administrator. Inventory restocked.'
        : `Order status updated to ${data.status}.`;

    const updated = await store.updateOrderStatus(
      order.id,
      data.status,
      data.note || defaultNote,
      stockRestored,
      paymentStatus
    );

    res.json({
      message: `Order ${order.orderNumber} updated to ${data.status}.`,
      order: updated,
    });
  } catch (err) {
    next(err);
  }
}
