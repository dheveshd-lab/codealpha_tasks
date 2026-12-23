// Centralized client state with lightweight subscriber notifications.

const emptyCart = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingCost: 0,
  tax: 0,
  total: 0,
  freeShippingThreshold: 150,
  hasStockIssues: false,
};

export const state = {
  booted: false,
  route: { name: 'home', param: null },
  user: null,
  cart: { ...emptyCart },
  cartOpen: false,
  mobileNavOpen: false,
  products: [],
  productsLoading: false,
  productsError: null,
  categories: [],
  filters: {
    search: '',
    category: 'All',
    sort: 'featured',
    inStock: false,
  },
  lastOrder: null,
  accountTab: 'orders',
  authMode: 'login',
  adminTab: 'overview',
  redirectAfterAuth: null,
};

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  for (const fn of listeners) fn(state);
}

export function resetCartState() {
  state.cart = { ...emptyCart, items: [] };
}
