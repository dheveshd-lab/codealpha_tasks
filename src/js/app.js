import { api } from './api.js';
import { renderCartDrawer } from './components/cartDrawer.js';
import { renderFooter } from './components/footer.js';
import { renderHeader } from './components/header.js';
import { showToast } from './components/toast.js';
import { h } from './dom.js';
import { notify, resetCartState, state, subscribe } from './state.js';
import { renderAccountView } from './views/accountView.js';
import { renderAdminView } from './views/adminView.js';
import { renderCheckoutView } from './views/checkoutView.js';
import { renderHomeView } from './views/homeView.js';
import { renderInfoView } from './views/infoView.js';
import { renderProductView } from './views/productView.js';

const root = document.getElementById('app');

function parseHashRoute() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path] = raw.split('?');
  const parts = path.split('/').filter(Boolean);

  if (parts.length === 0) return { name: 'home', param: null };
  if (parts[0] === 'product' && parts[1]) return { name: 'product', param: decodeURIComponent(parts[1]) };
  if (parts[0] === 'checkout') return { name: 'checkout', param: parts[1] || null };
  if (parts[0] === 'account') return { name: 'account', param: null };
  if (parts[0] === 'admin') return { name: 'admin', param: null };
  if (parts[0] === 'info') return { name: 'info', param: parts[1] || 'shipping' };
  return { name: 'home', param: null };
}

function navigate(name, param = null) {
  let hash = '#/';
  if (name === 'product' && param) hash = `#/product/${encodeURIComponent(param)}`;
  else if (name === 'checkout') hash = param ? `#/checkout/${encodeURIComponent(param)}` : '#/checkout';
  else if (name === 'account') hash = '#/account';
  else if (name === 'admin') hash = '#/admin';
  else if (name === 'info') hash = `#/info/${encodeURIComponent(param || 'shipping')}`;

  if (window.location.hash !== hash) {
    window.location.hash = hash;
  } else {
    state.route = { name, param };
    notify();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function scrollToCatalog() {
  if (state.route.name !== 'home') {
    navigate('home');
    window.setTimeout(() => {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  } else {
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  }
}

async function fetchCatalog() {
  state.productsLoading = true;
  state.productsError = null;
  notify();
  try {
    const [prodRes, catRes] = await Promise.all([
      api.listProducts(state.filters),
      api.listCategories(),
    ]);
    state.products = prodRes.products || [];
    state.categories = catRes.categories || [];
  } catch (err) {
    state.productsError = err.message || 'Unable to load products right now.';
  } finally {
    state.productsLoading = false;
    notify();
  }
}

async function syncCartFromServer() {
  if (!state.user) {
    resetCartState();
    notify();
    return;
  }
  try {
    const { cart } = await api.getCart();
    state.cart = cart;
  } catch {
    resetCartState();
  }
  notify();
}

async function handleAddItem(product, quantity = 1, selectedFinish = 'Standard') {
  if (!state.user) {
    showToast('Please sign in to save items to your shopping bag.', 'default');
    state.redirectAfterAuth = state.route.name === 'product' ? null : 'home';
    state.authMode = 'login';
    navigate('account');
    return;
  }

  try {
    const res = await api.addToCart(product.id, quantity, selectedFinish);
    state.cart = res.cart;
    state.cartOpen = true;
    showToast(`Added ${product.name} to bag.`, 'success');
    notify();
  } catch (err) {
    showToast(err.message || 'Could not add item to bag.', 'error');
  }
}

async function handleUpdateQty(item, nextQty) {
  try {
    const res = await api.updateCartItem(item.productId, nextQty, item.selectedFinish);
    state.cart = res.cart;
    notify();
  } catch (err) {
    showToast(err.message || 'Could not update quantity.', 'error');
  }
}

async function handleRemoveItem(item) {
  try {
    const res = await api.removeCartItem(item.productId, item.selectedFinish);
    state.cart = res.cart;
    showToast(`Removed ${item.name}.`);
    notify();
  } catch (err) {
    showToast(err.message || 'Could not remove item.', 'error');
  }
}

async function handleClearCart() {
  try {
    const res = await api.clearCart();
    state.cart = res.cart;
    showToast('Shopping bag cleared.');
    notify();
  } catch (err) {
    showToast(err.message || 'Could not clear bag.', 'error');
  }
}

function handleFilterChange(patch) {
  state.filters = { ...state.filters, ...patch };
  fetchCatalog();
}

function handleResetFilters() {
  state.filters = { search: '', category: 'All', sort: 'featured', inStock: false };
  fetchCatalog();
}

function renderApp() {
  if (!root) return;
  const main = h('main', { className: 'main-content' });

  switch (state.route.name) {
    case 'product':
      main.appendChild(
        renderProductView({
          idOrSlug: state.route.param,
          navigate,
          onAddItem: handleAddItem,
        })
      );
      break;
    case 'checkout':
      main.appendChild(
        renderCheckoutView({
          navigate,
          onRefreshProducts: fetchCatalog,
        })
      );
      break;
    case 'account':
      main.appendChild(
        renderAccountView({
          navigate,
          onAuthSuccess: async () => {
            await syncCartFromServer();
          },
        })
      );
      break;
    case 'admin':
      main.appendChild(
        renderAdminView({
          navigate,
          onAuthSuccess: async () => {
            await syncCartFromServer();
          },
          onRefreshProducts: fetchCatalog,
        })
      );
      break;
    case 'info':
      main.appendChild(renderInfoView({ topic: state.route.param, navigate }));
      break;
    default:
      main.appendChild(
        renderHomeView({
          navigate,
          onQuickAdd: (p) => handleAddItem(p, 1, p.finishOptions?.[0] || 'Standard'),
          onFilterChange: handleFilterChange,
          onResetFilters: handleResetFilters,
          scrollToCatalog,
        })
      );
      break;
  }

  root.replaceChildren(
    renderHeader(navigate, scrollToCatalog),
    main,
    renderFooter(navigate, (cat) => {
      handleFilterChange({ category: cat });
      scrollToCatalog();
    }),
    renderCartDrawer({
      navigate,
      onUpdateQty: handleUpdateQty,
      onRemoveItem: handleRemoveItem,
      onClearCart: handleClearCart,
    })
  );
}

async function boot() {
  state.route = parseHashRoute();
  subscribe(renderApp);

  window.addEventListener('hashchange', () => {
    state.route = parseHashRoute();
    state.mobileNavOpen = false;
    notify();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.cartOpen) {
      state.cartOpen = false;
      notify();
    }
  });

  // Check active HttpOnly session silently before first render
  try {
    const meRes = await api.me();
    state.user = meRes.user || null;
  } catch {
    state.user = null;
  }

  await Promise.all([fetchCatalog(), state.user ? syncCartFromServer() : Promise.resolve()]);
  state.booted = true;
  renderApp();
}

boot();
