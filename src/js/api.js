// ShopSphere REST API Client
// Auth bearer token is held strictly in JS memory alongside the server's HttpOnly cookie.
// Zero tokens or business records are stored in localStorage/sessionStorage.

let memoryToken = null;

export function setAuthToken(token) {
  memoryToken = token || null;
}

export function clearAuthToken() {
  memoryToken = null;
}

async function request(path, options = {}) {
  const headers = {
    'X-Requested-With': 'ShopSphere',
    ...(options.headers || {}),
  };

  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    credentials: 'include',
    headers,
    body: isFormData
      ? options.body
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: 'Unexpected server response.' };
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data?.details;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  getAdminStatus: () => request('/api/auth/admin/status'),
  setupAdmin: (payload) => request('/api/auth/admin/setup', { method: 'POST', body: payload }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  updateProfile: (payload) => request('/api/auth/profile', { method: 'PUT', body: payload }),

  // Products
  listProducts: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.sort) qs.set('sort', params.sort);
    if (params.inStock) qs.set('inStock', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/products${suffix}`);
  },
  listCategories: () => request('/api/products/categories'),
  getProduct: (idOrSlug) => request(`/api/products/${encodeURIComponent(idOrSlug)}`),

  // Cart
  getCart: () => request('/api/cart'),
  addToCart: (productId, quantity = 1, selectedFinish = 'Standard') =>
    request('/api/cart/items', { method: 'POST', body: { productId, quantity, selectedFinish } }),
  updateCartItem: (productId, quantity, selectedFinish) => {
    const qs = selectedFinish ? `?finish=${encodeURIComponent(selectedFinish)}` : '';
    return request(`/api/cart/items/${encodeURIComponent(productId)}${qs}`, {
      method: 'PUT',
      body: { quantity, selectedFinish },
    });
  },
  removeCartItem: (productId, selectedFinish) => {
    const qs = selectedFinish ? `?finish=${encodeURIComponent(selectedFinish)}` : '';
    return request(`/api/cart/items/${encodeURIComponent(productId)}${qs}`, {
      method: 'DELETE',
    });
  },
  clearCart: () => request('/api/cart', { method: 'DELETE' }),

  // Orders
  placeOrder: (payload) => request('/api/orders', { method: 'POST', body: payload }),
  listMyOrders: () => request('/api/orders'),
  getOrder: (id) => request(`/api/orders/${encodeURIComponent(id)}`),

  // Admin
  adminStats: () => request('/api/admin/stats'),
  adminProducts: () => request('/api/admin/products'),
  adminCreateProduct: (payload) => request('/api/admin/products', { method: 'POST', body: payload }),
  adminUpdateProduct: (id, payload) =>
    request(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  adminDeleteProduct: (id) =>
    request(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminUploadImage: (file) => {
    const form = new FormData();
    form.append('image', file);
    return request('/api/admin/uploads', { method: 'POST', body: form });
  },
  adminCustomers: () => request('/api/admin/customers'),
  adminOrders: (status = 'all') =>
    request(`/api/admin/orders?status=${encodeURIComponent(status)}`),
  adminUpdateOrderStatus: (id, status, note = '') =>
    request(`/api/admin/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status, note },
    }),
};
