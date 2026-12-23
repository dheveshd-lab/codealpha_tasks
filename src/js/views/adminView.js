import { api, setAuthToken } from '../api.js';
import { showToast } from '../components/toast.js';
import { createProductMedia, formatDate, formatMoney, h, icon, svgEl } from '../dom.js';
import { notify, state } from '../state.js';

const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

export function renderAdminView({ navigate, onAuthSuccess, onRefreshProducts }) {
  const container = h('section', { className: 'page-section' });
  const inner = h('div', { className: 'container dashboard-layout' });
  container.appendChild(inner);

  if (state.user && state.user.role === 'admin') {
    buildAdminConsole(inner, { navigate, onRefreshProducts });
    return container;
  }

  // Non-admin gate: inspect server setup status first
  const loadingBox = h(
    'div',
    { className: 'state-box' },
    h('div', { className: 'spinner', 'aria-hidden': 'true' }),
    h('p', null, 'Checking administrator access…')
  );
  inner.appendChild(loadingBox);

  api
    .getAdminStatus()
    .then((status) => {
      if (!document.body.contains(inner)) return;
      if (status.setupRequired) {
        inner.replaceChildren(renderFirstRunAdminSetup({ navigate, onAuthSuccess }));
      } else if (state.user && state.user.role !== 'admin') {
        inner.replaceChildren(
          h(
            'div',
            { className: 'state-box', style: { maxWidth: '540px', marginInline: 'auto' } },
            h('h2', null, 'Administrator access required'),
            h('p', null, `You are currently signed in as ${state.user.email} (customer). Sign in with an administrator account to manage inventory, customers, and orders.`),
            h('button', { type: 'button', className: 'btn btn-primary', onClick: () => navigate('account') }, 'Back to Customer Account')
          )
        );
      } else {
        inner.replaceChildren(renderAdminLogin({ navigate, onAuthSuccess }));
      }
    })
    .catch((err) => {
      if (!document.body.contains(inner)) return;
      inner.replaceChildren(h('div', { className: 'error-banner' }, err.message || 'Could not reach admin auth status endpoint.'));
    });

  return container;
}

function renderFirstRunAdminSetup({ navigate, onAuthSuccess }) {
  const errorBox = h('div', { className: 'error-banner', style: { display: 'none' } });
  const nameInput = h('input', { className: 'form-input', required: true, placeholder: 'Store Administrator' });
  const emailInput = h('input', { className: 'form-input', type: 'email', required: true, placeholder: 'admin@shopsphere.local' });
  const passwordInput = h('input', { className: 'form-input', type: 'password', required: true, minLength: '10', placeholder: 'At least 10 characters' });
  const submitBtn = h('button', { type: 'submit', className: 'btn btn-primary btn-full' }, 'Claim Administrator Account');

  return h(
    'div',
    { className: 'auth-wrapper panel' },
    h('h1', { style: { fontSize: '1.55rem', marginBottom: '8px' } }, 'Set up ShopSphere Admin'),
    h(
      'p',
      { style: { fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '20px' } },
      'No administrator credentials are configured yet. Create the initial owner account below. Once claimed, this setup form locks permanently.'
    ),
    h(
      'form',
      {
        style: { display: 'flex', flexDirection: 'column', gap: '16px' },
        onSubmit: async (e) => {
          e.preventDefault();
          errorBox.style.display = 'none';
          submitBtn.disabled = true;
          try {
            const res = await api.setupAdmin({
              name: nameInput.value.trim(),
              email: emailInput.value.trim(),
              password: passwordInput.value,
            });
            setAuthToken(res.token);
            state.user = res.user;
            await onAuthSuccess();
            showToast('Administrator account created.', 'success');
            navigate('admin');
          } catch (err) {
            errorBox.textContent = err.message || 'Setup failed.';
            errorBox.style.display = 'block';
            submitBtn.disabled = false;
          }
        },
      },
      errorBox,
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Admin Name'), nameInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Admin Email'), emailInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Admin Password (10+ characters)'), passwordInput),
      submitBtn
    )
  );
}

function renderAdminLogin({ navigate, onAuthSuccess }) {
  const errorBox = h('div', { className: 'error-banner', style: { display: 'none' } });
  const emailInput = h('input', { className: 'form-input', type: 'email', required: true, placeholder: 'admin@example.com' });
  const passwordInput = h('input', { className: 'form-input', type: 'password', required: true, placeholder: 'Enter password' });
  const submitBtn = h('button', { type: 'submit', className: 'btn btn-primary btn-full' }, 'Sign In to Admin Console');

  return h(
    'div',
    { className: 'auth-wrapper panel' },
    h('h1', { style: { fontSize: '1.55rem', marginBottom: '8px' } }, 'Administrator Sign In'),
    h(
      'p',
      { style: { fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '20px' } },
      'Protected console for catalog inventory, order fulfillment, customer records, and sales reporting.'
    ),
    h(
      'form',
      {
        style: { display: 'flex', flexDirection: 'column', gap: '16px' },
        onSubmit: async (e) => {
          e.preventDefault();
          errorBox.style.display = 'none';
          submitBtn.disabled = true;
          try {
            const res = await api.login({
              email: emailInput.value.trim(),
              password: passwordInput.value,
            });
            if (res.user.role !== 'admin') {
              errorBox.textContent = 'This account does not have administrator privileges.';
              errorBox.style.display = 'block';
              submitBtn.disabled = false;
              return;
            }
            setAuthToken(res.token);
            state.user = res.user;
            await onAuthSuccess();
            showToast('Signed in to Admin Console.', 'success');
            navigate('admin');
          } catch (err) {
            errorBox.textContent = err.message || 'Sign in failed.';
            errorBox.style.display = 'block';
            submitBtn.disabled = false;
          }
        },
      },
      errorBox,
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Email Address'), emailInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Password'), passwordInput),
      submitBtn
    )
  );
}

function buildAdminConsole(inner, { navigate, onRefreshProducts }) {
  const header = h(
    'div',
    { className: 'dashboard-head' },
    h(
      'div',
      null,
      h('h1', { className: 'section-title' }, 'Admin Console'),
      h('p', { className: 'section-subtitle' }, `Signed in as ${state.user.email}`)
    ),
    h(
      'div',
      { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } },
      h(
        'button',
        {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          onClick: () => openProductModal(null, async () => {
            await onRefreshProducts();
            state.adminTab = 'products';
            notify();
          }),
        },
        'Add Product'
      ),
      h('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => navigate('home') }, 'View Storefront')
    )
  );

  const tabBar = h(
    'div',
    { className: 'tab-bar', role: 'tablist' },
    [
      { id: 'overview', label: 'Overview' },
      { id: 'products', label: 'Products' },
      { id: 'orders', label: 'Orders' },
      { id: 'customers', label: 'Customers' },
    ].map((tab) =>
      h(
        'button',
        {
          type: 'button',
          role: 'tab',
          className: `category-tab${state.adminTab === tab.id ? ' is-active' : ''}`,
          onClick: () => {
            state.adminTab = tab.id;
            notify();
          },
        },
        tab.label
      )
    )
  );

  const slot = h(
    'div',
    { className: 'state-box' },
    h('div', { className: 'spinner', 'aria-hidden': 'true' }),
    h('p', null, 'Loading dashboard data…')
  );

  inner.append(header, tabBar, slot);

  if (state.adminTab === 'overview') {
    loadOverview(slot);
  } else if (state.adminTab === 'products') {
    loadProducts(slot, onRefreshProducts);
  } else if (state.adminTab === 'orders') {
    loadOrders(slot, onRefreshProducts);
  } else {
    loadCustomers(slot);
  }
}

function loadOverview(slot) {
  api
    .adminStats()
    .then(({ stats }) => {
      if (!document.body.contains(slot)) return;

      const kpis = h(
        'div',
        { className: 'kpi-grid' },
        kpiCard('Total Revenue', formatMoney(stats.totalRevenue), `Avg order ${formatMoney(stats.avgOrderValue)}`),
        kpiCard('Orders', String(stats.totalOrders), `${stats.activeOrders} active`),
        kpiCard('Catalog Products', String(stats.totalProducts), `${stats.lowStockCount} low stock`),
        kpiCard('Customers', String(stats.totalCustomers), 'Registered accounts')
      );

      const timelineChart = buildRevenueChart(stats.revenueTimeline || []);
      const categoryBreakdown = buildCategoryBars(stats.revenueByCategory || []);

      const lowStockPanel = h(
        'div',
        { className: 'panel panel-tight' },
        h('h2', { style: { fontSize: '1.05rem', marginBottom: '12px' } }, 'Low Stock Alerts'),
        stats.lowStockItems?.length
          ? h(
              'div',
              { className: 'table-scroll' },
              h(
                'table',
                { className: 'data-table', style: { minWidth: '420px' } },
                h('thead', null, h('tr', null, h('th', null, 'Product'), h('th', null, 'SKU'), h('th', null, 'Stock'))),
                h(
                  'tbody',
                  null,
                  stats.lowStockItems.map((item) =>
                    h(
                      'tr',
                      null,
                      h('td', null, item.name),
                      h('td', { className: 'mono' }, item.sku),
                      h('td', { className: item.stock === 0 ? 'stock-text-out mono' : 'stock-text-low mono' }, String(item.stock))
                    )
                  )
                )
              )
            )
          : h('p', { style: { fontSize: '0.875rem', color: 'var(--color-text-secondary)' } }, 'All active products have healthy inventory levels.')
      );

      const dbInfo = stats.database || {};
      const storageNote = h(
        'p',
        { style: { fontSize: '0.8rem', color: dbInfo.note ? 'var(--color-warning)' : 'var(--color-text-muted)' } },
        dbInfo.mode === 'mongodb'
          ? 'Active datastore: MongoDB (Mongoose connected).'
          : dbInfo.note
            ? `Active datastore: Server-side file store (data/shopsphere-store.json). MongoDB note: ${dbInfo.note}`
            : 'Active datastore: Persistent server-side file store (data/shopsphere-store.json). Set MONGODB_URI to connect MongoDB/Mongoose.'
      );

      const wrap = h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '24px' } },
        kpis,
        h(
          'div',
          { className: 'analytics-grid' },
          h('div', { className: 'panel panel-tight' }, h('h2', { style: { fontSize: '1.05rem', marginBottom: '16px' } }, '7-Day Revenue Trend'), timelineChart),
          h('div', { className: 'panel panel-tight' }, h('h2', { style: { fontSize: '1.05rem', marginBottom: '16px' } }, 'Revenue by Category'), categoryBreakdown)
        ),
        lowStockPanel,
        storageNote
      );

      slot.replaceWith(wrap);
    })
    .catch((err) => {
      if (!document.body.contains(slot)) return;
      slot.replaceWith(h('div', { className: 'error-banner' }, err.message || 'Could not load statistics.'));
    });
}

function kpiCard(label, value, sub) {
  return h(
    'div',
    { className: 'kpi-card' },
    h('div', { className: 'kpi-label' }, label),
    h('div', { className: 'kpi-value' }, value),
    h('div', { className: 'kpi-sub' }, sub)
  );
}

function buildRevenueChart(timeline) {
  const maxVal = Math.max(100, ...timeline.map((d) => d.revenue));
  const width = 560;
  const height = 210;
  const padBottom = 30;
  const padTop = 18;
  const barAreaH = height - padBottom - padTop;
  const step = width / Math.max(1, timeline.length);

  const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart-bars', role: 'img', 'aria-label': '7-day revenue bar chart' });
  svg.appendChild(svgEl('line', { x1: 0, y1: height - padBottom, x2: width, y2: height - padBottom, stroke: '#e2e4e8', 'stroke-width': 1 }));

  timeline.forEach((pt, idx) => {
    const barW = Math.min(44, step * 0.56);
    const x = idx * step + (step - barW) / 2;
    const hVal = pt.revenue > 0 ? Math.max(6, (pt.revenue / maxVal) * barAreaH) : 2;
    const y = height - padBottom - hVal;

    svg.appendChild(
      svgEl('rect', {
        x,
        y,
        width: barW,
        height: hVal,
        rx: 4,
        fill: pt.revenue > 0 ? '#1d4ed8' : '#e2e4e8',
      })
    );
    const label = svgEl('text', {
      x: x + barW / 2,
      y: height - 10,
      'text-anchor': 'middle',
      fill: '#666e7a',
      'font-size': '11',
      'font-family': 'JetBrains Mono, monospace',
    });
    label.textContent = pt.date.slice(5);
    svg.appendChild(label);
  });

  return svg;
}

function buildCategoryBars(rows) {
  if (!rows.length) {
    return h('p', { style: { fontSize: '0.875rem', color: 'var(--color-text-secondary)' } }, 'Category breakdown will appear after orders are placed.');
  }
  const maxVal = Math.max(1, ...rows.map((r) => r.revenue));
  return h(
    'div',
    { className: 'cat-bar-list' },
    rows.map((row) =>
      h(
        'div',
        { className: 'cat-bar-row' },
        h('div', { className: 'cat-bar-meta' }, h('span', null, row.category), h('span', { className: 'mono' }, formatMoney(row.revenue))),
        h(
          'div',
          { className: 'cat-bar-track' },
          h('div', { className: 'cat-bar-fill', style: { width: `${(row.revenue / maxVal) * 100}%` } })
        )
      )
    )
  );
}

function loadProducts(slot, onRefreshProducts) {
  api
    .adminProducts()
    .then(({ products }) => {
      if (!document.body.contains(slot)) return;

      const wrap = h(
        'div',
        { className: 'panel panel-tight' },
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' } },
          h('h2', { style: { fontSize: '1.1rem' } }, `Catalog Inventory (${products.length})`),
          h(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              onClick: () => openProductModal(null, async () => {
                await onRefreshProducts();
                notify();
              }),
            },
            'New Product'
          )
        ),
        products.length
          ? h(
              'div',
              { className: 'table-scroll' },
              h(
                'table',
                { className: 'data-table' },
                h(
                  'thead',
                  null,
                  h('tr', null, h('th', null, 'Product'), h('th', null, 'SKU'), h('th', null, 'Category'), h('th', null, 'Price'), h('th', null, 'Stock'), h('th', null, 'Status'), h('th', null, 'Actions'))
                ),
                h(
                  'tbody',
                  null,
                  products.map((product) =>
                    h(
                      'tr',
                      null,
                      h(
                        'td',
                        null,
                        h(
                          'div',
                          { className: 'table-product-cell' },
                          h('div', { className: 'table-thumb' }, createProductMedia(product)),
                          h('span', { style: { fontWeight: '500' } }, product.name)
                        )
                      ),
                      h('td', { className: 'mono' }, product.sku),
                      h('td', null, product.category),
                      h('td', { className: 'mono' }, formatMoney(product.price)),
                      h('td', { className: `mono ${product.stock === 0 ? 'stock-text-out' : product.stock <= 5 ? 'stock-text-low' : ''}` }, String(product.stock)),
                      h('td', null, product.active ? 'Visible' : 'Hidden'),
                      h(
                        'td',
                        null,
                        h(
                          'div',
                          { style: { display: 'flex', gap: '6px' } },
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'btn btn-secondary btn-sm',
                              onClick: () => openProductModal(product, async () => {
                                await onRefreshProducts();
                                notify();
                              }),
                            },
                            'Edit'
                          ),
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'btn btn-danger btn-sm',
                              onClick: () => openDeleteConfirmModal(product, async () => {
                                await onRefreshProducts();
                                notify();
                              }),
                            },
                            'Delete'
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          : h('p', { style: { color: 'var(--color-text-secondary)' } }, 'No products in catalog yet.')
      );

      slot.replaceWith(wrap);
    })
    .catch((err) => {
      if (!document.body.contains(slot)) return;
      slot.replaceWith(h('div', { className: 'error-banner' }, err.message || 'Could not load products.'));
    });
}

function openProductModal(existing, onSaved) {
  const isEdit = Boolean(existing);
  const errorBox = h('div', { className: 'error-banner', style: { display: 'none' } });

  const nameInput = h('input', { className: 'form-input', required: true, value: existing?.name || '' });
  const skuInput = h('input', { className: 'form-input mono', required: true, value: existing?.sku || '', placeholder: 'SS-NEW-010' });
  const categoryInput = h('input', { className: 'form-input', required: true, value: existing?.category || 'Workspace' });
  const brandInput = h('input', { className: 'form-input', value: existing?.brand || 'ShopSphere Atelier' });
  const priceInput = h('input', { className: 'form-input mono', type: 'number', step: '0.01', min: '0.01', required: true, value: existing?.price ?? '' });
  const stockInput = h('input', { className: 'form-input mono', type: 'number', step: '1', min: '0', required: true, value: existing?.stock ?? '10' });
  const finishesInput = h('input', { className: 'form-input', value: (existing?.finishOptions || ['Standard']).join(', '), placeholder: 'Matte Slate, Silver' });
  const shortInput = h('input', { className: 'form-input', value: existing?.shortDescription || '', placeholder: 'Concise 1-line summary for product cards' });
  const descInput = h('textarea', { className: 'form-textarea', required: true, minLength: '10', value: existing?.description || '' });
  const imageUrlInput = h('input', { className: 'form-input', value: existing?.imageUrl || '', placeholder: '/uploads/... or https://...' });
  const plateSelect = h(
    'select',
    { className: 'form-input' },
    ['minimal', 'speaker', 'charger', 'tray', 'halo'].map((k) =>
      h('option', { value: k, selected: (existing?.svgPlate || 'minimal') === k }, `Studio Plate: ${k}`)
    )
  );
  const featuredCheck = h('input', { type: 'checkbox', checked: Boolean(existing?.featured) });
  const activeCheck = h('input', { type: 'checkbox', checked: existing ? existing.active !== false : true });

  const previewBox = h('div', { className: 'upload-preview' }, createProductMedia(existing || { svgPlate: 'minimal', name: 'Preview' }));
  const refreshPreview = () => {
    previewBox.replaceChildren(
      createProductMedia({
        imageUrl: imageUrlInput.value.trim(),
        svgPlate: plateSelect.value,
        name: nameInput.value.trim() || 'Preview',
      })
    );
  };
  imageUrlInput.addEventListener('input', refreshPreview);
  plateSelect.addEventListener('change', refreshPreview);

  const fileInput = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', style: { display: 'none' } });
  const uploadBtn = h('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => fileInput.click() }, icon('upload', 15), 'Upload Image');

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Uploading…';
    try {
      const res = await api.adminUploadImage(file);
      imageUrlInput.value = res.imageUrl;
      refreshPreview();
      showToast('Product image uploaded.', 'success');
    } catch (err) {
      errorBox.textContent = err.message || 'Image upload failed.';
      errorBox.style.display = 'block';
    } finally {
      uploadBtn.disabled = false;
      uploadBtn.replaceChildren(icon('upload', 15), 'Upload Image');
    }
  });

  const backdrop = h('div', { className: 'modal-backdrop' });
  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  const saveBtn = h('button', { type: 'submit', className: 'btn btn-primary' }, isEdit ? 'Save Changes' : 'Create Product');

  const card = h(
    'div',
    { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' },
    h(
      'div',
      { className: 'modal-head' },
      h('h2', { style: { fontSize: '1.25rem' } }, isEdit ? `Edit ${existing.name}` : 'Add New Product'),
      h('button', { type: 'button', className: 'btn btn-ghost btn-sm', onClick: close }, icon('close', 18))
    ),
    h(
      'form',
      {
        style: { display: 'flex', flexDirection: 'column', gap: '16px' },
        onSubmit: async (e) => {
          e.preventDefault();
          errorBox.style.display = 'none';
          saveBtn.disabled = true;
          try {
            const payload = {
              name: nameInput.value.trim(),
              sku: skuInput.value.trim().toUpperCase(),
              category: categoryInput.value.trim(),
              brand: brandInput.value.trim() || 'ShopSphere Atelier',
              price: Number(priceInput.value),
              stock: Number.parseInt(stockInput.value, 10),
              finishOptions: finishesInput.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              shortDescription: shortInput.value.trim(),
              description: descInput.value.trim(),
              imageUrl: imageUrlInput.value.trim(),
              svgPlate: plateSelect.value,
              featured: featuredCheck.checked,
              active: activeCheck.checked,
            };
            if (isEdit) {
              await api.adminUpdateProduct(existing.id, payload);
              showToast('Product updated.', 'success');
            } else {
              await api.adminCreateProduct(payload);
              showToast('Product created.', 'success');
            }
            close();
            await onSaved();
          } catch (err) {
            errorBox.textContent = err.message || 'Could not save product.';
            errorBox.style.display = 'block';
            saveBtn.disabled = false;
          }
        },
      },
      errorBox,
      h(
        'div',
        { className: 'form-grid' },
        h('div', { className: 'form-field is-full' }, h('label', { className: 'form-label' }, 'Product Name'), nameInput),
        h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'SKU'), skuInput),
        h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Category'), categoryInput),
        h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Price (USD)'), priceInput),
        h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Stock Quantity'), stockInput),
        h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Brand'), brandInput),
        h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Finishes (comma-separated)'), finishesInput),
        h('div', { className: 'form-field is-full' }, h('label', { className: 'form-label' }, 'Short Card Summary'), shortInput),
        h('div', { className: 'form-field is-full' }, h('label', { className: 'form-label' }, 'Full Description'), descInput),
        h(
          'div',
          { className: 'form-field is-full' },
          h('label', { className: 'form-label' }, 'Product Image (upload file or paste https/path URL)'),
          h('div', { className: 'upload-row' }, previewBox, h('div', { style: { flex: 1, minWidth: '200px', display: 'flex', flexDirection: 'column', gap: '8px' } }, imageUrlInput, h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, uploadBtn, fileInput, plateSelect)))
        ),
        h(
          'div',
          { className: 'form-field is-full', style: { flexDirection: 'row', gap: '20px', flexWrap: 'wrap' } },
          h('label', { className: 'checkbox-label' }, featuredCheck, h('span', null, 'Featured on storefront')),
          h('label', { className: 'checkbox-label' }, activeCheck, h('span', null, 'Visible in catalog'))
        )
      ),
      h(
        'div',
        { style: { display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '8px' } },
        h('button', { type: 'button', className: 'btn btn-secondary', onClick: close }, 'Cancel'),
        saveBtn
      )
    )
  );

  backdrop.appendChild(card);
  document.body.appendChild(backdrop);
}

function openDeleteConfirmModal(product, onDeleted) {
  const backdrop = h('div', { className: 'modal-backdrop' });
  const close = () => backdrop.remove();
  const confirmBtn = h(
    'button',
    {
      type: 'button',
      className: 'btn btn-danger',
      onClick: async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Deleting…';
        try {
          await api.adminDeleteProduct(product.id);
          showToast(`Deleted ${product.name}.`, 'success');
          close();
          await onDeleted();
        } catch (err) {
          showToast(err.message || 'Delete failed.', 'error');
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Delete Product';
        }
      },
    },
    'Delete Product'
  );

  backdrop.appendChild(
    h(
      'div',
      { className: 'modal-card', style: { maxWidth: '440px' }, role: 'dialog', 'aria-modal': 'true' },
      h('h2', { style: { fontSize: '1.2rem', marginBottom: '10px' } }, 'Delete product?'),
      h('p', { style: { color: 'var(--color-text-secondary)', fontSize: '0.9rem', marginBottom: '20px' } }, `Remove "${product.name}" (${product.sku}) from the catalog? Existing order history snapshots remain intact.`),
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '10px' } }, h('button', { type: 'button', className: 'btn btn-secondary', onClick: close }, 'Cancel'), confirmBtn)
    )
  );
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  document.body.appendChild(backdrop);
}

function loadOrders(slot, onRefreshProducts, statusFilter = 'all') {
  api
    .adminOrders(statusFilter)
    .then(({ orders }) => {
      if (!document.body.contains(slot)) return;

      const filterSelect = h(
        'select',
        {
          className: 'select-input',
          'aria-label': 'Filter orders by status',
          onChange: (e) => loadOrders(wrap, onRefreshProducts, e.target.value),
        },
        h('option', { value: 'all', selected: statusFilter === 'all' }, 'All Statuses'),
        ORDER_STATUSES.map((st) =>
          h('option', { value: st, selected: statusFilter === st }, st.charAt(0).toUpperCase() + st.slice(1))
        )
      );

      const wrap = h(
        'div',
        { className: 'panel panel-tight' },
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' } },
          h('h2', { style: { fontSize: '1.1rem' } }, `Customer Orders (${orders.length})`),
          filterSelect
        ),
        orders.length
          ? h(
              'div',
              { className: 'table-scroll' },
              h(
                'table',
                { className: 'data-table' },
                h(
                  'thead',
                  null,
                  h('tr', null, h('th', null, 'Order'), h('th', null, 'Customer'), h('th', null, 'Date'), h('th', null, 'Total'), h('th', null, 'Payment'), h('th', null, 'Status'), h('th', null, 'Details'))
                ),
                h(
                  'tbody',
                  null,
                  orders.map((order) => {
                    const statusSel = h(
                      'select',
                      {
                        className: 'form-input',
                        style: { minHeight: '34px', padding: '4px 10px', width: 'auto', fontSize: '0.8rem' },
                        'aria-label': `Update status for order ${order.orderNumber}`,
                        onChange: async () => {
                          const nextStatus = statusSel.value;
                          statusSel.disabled = true;
                          try {
                            await api.adminUpdateOrderStatus(order.id, nextStatus);
                            showToast(`${order.orderNumber} updated to ${nextStatus}.`, 'success');
                            if (nextStatus === 'cancelled') await onRefreshProducts();
                            loadOrders(wrap, onRefreshProducts, statusFilter);
                          } catch (err) {
                            showToast(err.message || 'Status update failed.', 'error');
                            statusSel.disabled = false;
                            statusSel.value = order.status;
                          }
                        },
                      },
                      ORDER_STATUSES.map((st) =>
                        h('option', { value: st, selected: order.status === st }, st.charAt(0).toUpperCase() + st.slice(1))
                      )
                    );

                    return h(
                      'tr',
                      null,
                      h('td', { className: 'mono', style: { fontWeight: '500' } }, order.orderNumber),
                      h('td', null, h('div', null, order.customerName), h('div', { style: { fontSize: '0.75rem', color: 'var(--color-text-muted)' } }, order.customerEmail)),
                      h('td', null, formatDate(order.createdAt)),
                      h('td', { className: 'mono' }, formatMoney(order.total)),
                      h('td', { style: { fontSize: '0.8rem' } }, order.paymentMethod === 'demo_card' ? 'Demo Card' : 'Demo COD'),
                      h('td', null, statusSel),
                      h('td', null, h('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => openOrderDetailModal(order) }, 'View'))
                    );
                  })
                )
              )
            )
          : h('p', { style: { color: 'var(--color-text-secondary)', fontSize: '0.9rem' } }, 'No orders match the selected filter.')
      );

      slot.replaceWith(wrap);
    })
    .catch((err) => {
      if (!document.body.contains(slot)) return;
      slot.replaceWith(h('div', { className: 'error-banner' }, err.message || 'Could not load orders.'));
    });
}

function openOrderDetailModal(order) {
  const backdrop = h('div', { className: 'modal-backdrop' });
  const close = () => backdrop.remove();
  const addr = order.shippingAddress;

  backdrop.appendChild(
    h(
      'div',
      { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' },
      h(
        'div',
        { className: 'modal-head' },
        h('div', null, h('h2', { className: 'mono', style: { fontSize: '1.15rem' } }, order.orderNumber), h('p', { style: { fontSize: '0.8rem', color: 'var(--color-text-muted)' } }, `${formatDate(order.createdAt)} · Ref ${order.paymentReference}`)),
        h('button', { type: 'button', className: 'btn btn-ghost btn-sm', onClick: close }, icon('close', 18))
      ),
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
        h('div', { style: { fontSize: '0.875rem' } }, h('strong', null, 'Ship To: '), `${addr.fullName}, ${addr.street}, ${addr.city}, ${addr.state} ${addr.postalCode}, ${addr.country} · ${addr.phone}`),
        order.notes ? h('div', { style: { fontSize: '0.875rem', color: 'var(--color-text-secondary)' } }, h('strong', null, 'Notes: '), order.notes) : null,
        h(
          'div',
          { className: 'table-scroll' },
          h(
            'table',
            { className: 'data-table', style: { minWidth: '420px' } },
            h('thead', null, h('tr', null, h('th', null, 'Item'), h('th', null, 'Finish'), h('th', null, 'Qty'), h('th', null, 'Total'))),
            h(
              'tbody',
              null,
              order.items.map((item) =>
                h('tr', null, h('td', null, item.name), h('td', null, item.selectedFinish), h('td', { className: 'mono' }, item.quantity), h('td', { className: 'mono' }, formatMoney(item.lineTotal)))
              )
            )
          )
        ),
        h(
          'div',
          { className: 'order-timeline' },
          h('span', { className: 'option-group-label' }, 'Timeline'),
          (order.statusHistory || []).map((ev) =>
            h('div', { className: 'timeline-event' }, h('span', null, `${ev.status} — ${ev.note}`), h('span', { className: 'mono' }, formatDate(ev.updatedAt)))
          )
        )
      )
    )
  );
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  document.body.appendChild(backdrop);
}

function loadCustomers(slot) {
  api
    .adminCustomers()
    .then(({ customers }) => {
      if (!document.body.contains(slot)) return;
      const wrap = h(
        'div',
        { className: 'panel panel-tight' },
        h('h2', { style: { fontSize: '1.1rem', marginBottom: '16px' } }, `Registered Customers (${customers.length})`),
        customers.length
          ? h(
              'div',
              { className: 'table-scroll' },
              h(
                'table',
                { className: 'data-table' },
                h('thead', null, h('tr', null, h('th', null, 'Customer'), h('th', null, 'Email'), h('th', null, 'Joined'), h('th', null, 'Orders'), h('th', null, 'Total Spent'))),
                h(
                  'tbody',
                  null,
                  customers.map((c) =>
                    h(
                      'tr',
                      null,
                      h('td', { style: { fontWeight: '500' } }, c.name),
                      h('td', null, c.email),
                      h('td', null, formatDate(c.createdAt)),
                      h('td', { className: 'mono' }, String(c.orderCount)),
                      h('td', { className: 'mono' }, formatMoney(c.totalSpent))
                    )
                  )
                )
              )
            )
          : h('p', { style: { color: 'var(--color-text-secondary)', fontSize: '0.9rem' } }, 'No customer accounts registered yet.')
      );
      slot.replaceWith(wrap);
    })
    .catch((err) => {
      if (!document.body.contains(slot)) return;
      slot.replaceWith(h('div', { className: 'error-banner' }, err.message || 'Could not load customers.'));
    });
}
