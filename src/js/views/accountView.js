import { api, clearAuthToken, setAuthToken } from '../api.js';
import { showToast } from '../components/toast.js';
import { formatDate, formatMoney, h } from '../dom.js';
import { notify, resetCartState, state } from '../state.js';

export function renderAccountView({ navigate, onAuthSuccess }) {
  if (!state.user) {
    return renderAuthForm({ navigate, onAuthSuccess });
  }

  const container = h('section', { className: 'page-section' });
  const inner = h('div', { className: 'container dashboard-layout' });
  container.appendChild(inner);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // clear client state regardless
    }
    clearAuthToken();
    state.user = null;
    resetCartState();
    showToast('Signed out of ShopSphere.');
    navigate('home');
  };

  inner.appendChild(
    h(
      'div',
      { className: 'dashboard-head' },
      h(
        'div',
        null,
        h('h1', { className: 'section-title' }, `Welcome, ${state.user.name}`),
        h('p', { className: 'section-subtitle' }, `${state.user.email} · ${state.user.role === 'admin' ? 'Administrator Account' : 'Customer Account'}`)
      ),
      h(
        'div',
        { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } },
        state.user.role === 'admin'
          ? h('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => navigate('admin') }, 'Open Admin Console')
          : null,
        h('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: handleLogout }, 'Sign Out')
      )
    )
  );

  const tabBar = h(
    'div',
    { className: 'tab-bar', role: 'tablist' },
    [
      { id: 'orders', label: 'Order History' },
      { id: 'profile', label: 'Profile & Address' },
    ].map((tab) =>
      h(
        'button',
        {
          type: 'button',
          role: 'tab',
          className: `category-tab${state.accountTab === tab.id ? ' is-active' : ''}`,
          onClick: () => {
            state.accountTab = tab.id;
            notify();
          },
        },
        tab.label
      )
    )
  );
  inner.appendChild(tabBar);

  if (state.accountTab === 'profile') {
    inner.appendChild(renderProfileEditor());
  } else {
    const ordersSlot = h(
      'div',
      { className: 'state-box' },
      h('div', { className: 'spinner', 'aria-hidden': 'true' }),
      h('p', null, 'Loading your orders…')
    );
    inner.appendChild(ordersSlot);

    api
      .listMyOrders()
      .then(({ orders }) => {
        if (!document.body.contains(ordersSlot)) return;
        if (!orders.length) {
          ordersSlot.replaceWith(
            h(
              'div',
              { className: 'state-box' },
              h('h3', null, 'No orders yet'),
              h('p', null, 'When you place an order, your receipt and status timeline will appear here.'),
              h('button', { type: 'button', className: 'btn btn-primary', onClick: () => navigate('home') }, 'Start Shopping')
            )
          );
          return;
        }

        const list = h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: '18px' } },
          orders.map((order) =>
            h(
              'article',
              { className: 'order-card' },
              h(
                'div',
                { className: 'order-card-head' },
                h(
                  'div',
                  null,
                  h('div', { className: 'mono', style: { fontWeight: '600', fontSize: '0.95rem' } }, order.orderNumber),
                  h('div', { style: { fontSize: '0.8rem', color: 'var(--color-text-muted)' } }, `${formatDate(order.createdAt)} · ${order.items.length} item${order.items.length === 1 ? '' : 's'} · ${order.paymentMethod === 'demo_card' ? 'Demo Card' : 'Demo COD'}`)
                ),
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: '16px' } },
                  h('span', { className: `status-label status-${order.status}` }, order.status),
                  h('span', { className: 'mono', style: { fontWeight: '600' } }, formatMoney(order.total))
                )
              ),
              h(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
                order.items.map((item) =>
                  h(
                    'div',
                    { style: { display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', color: 'var(--color-text-secondary)' } },
                    h('span', null, `${item.name} (${item.selectedFinish}) × ${item.quantity}`),
                    h('span', { className: 'mono' }, formatMoney(item.lineTotal))
                  )
                )
              ),
              h(
                'div',
                { className: 'order-timeline' },
                h('span', { className: 'option-group-label', style: { marginBottom: '2px' } }, 'Status History'),
                (order.statusHistory || []).map((ev) =>
                  h(
                    'div',
                    { className: 'timeline-event' },
                    h('span', null, `${ev.status.charAt(0).toUpperCase() + ev.status.slice(1)} — ${ev.note}`),
                    h('span', { className: 'mono', style: { whiteSpace: 'nowrap' } }, formatDate(ev.updatedAt))
                  )
                )
              )
            )
          )
        );
        ordersSlot.replaceWith(list);
      })
      .catch((err) => {
        if (!document.body.contains(ordersSlot)) return;
        ordersSlot.replaceWith(
          h('div', { className: 'error-banner' }, err.message || 'Unable to load order history.')
        );
      });
  }

  return container;
}

function renderProfileEditor() {
  const user = state.user;
  const addr = user.address || {};
  const msgBox = h('div', { style: { display: 'none' } });

  const nameInput = h('input', { className: 'form-input', required: true, value: user.name || '' });
  const phoneInput = h('input', { className: 'form-input', type: 'tel', value: user.phone || '' });
  const fullNameInput = h('input', { className: 'form-input', value: addr.fullName || user.name || '' });
  const streetInput = h('input', { className: 'form-input', value: addr.street || '' });
  const cityInput = h('input', { className: 'form-input', value: addr.city || '' });
  const stateInput = h('input', { className: 'form-input', value: addr.state || '' });
  const postalInput = h('input', { className: 'form-input', value: addr.postalCode || '' });
  const countryInput = h('input', { className: 'form-input', value: addr.country || '' });
  const saveBtn = h('button', { type: 'submit', className: 'btn btn-primary' }, 'Save Changes');

  return h(
    'form',
    {
      className: 'panel',
      style: { maxWidth: '720px', display: 'flex', flexDirection: 'column', gap: '20px' },
      onSubmit: async (e) => {
        e.preventDefault();
        msgBox.style.display = 'none';
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving…';
        try {
          const res = await api.updateProfile({
            name: nameInput.value.trim(),
            phone: phoneInput.value.trim(),
            address: {
              fullName: fullNameInput.value.trim(),
              street: streetInput.value.trim(),
              city: cityInput.value.trim(),
              state: stateInput.value.trim(),
              postalCode: postalInput.value.trim(),
              country: countryInput.value.trim(),
              phone: phoneInput.value.trim(),
            },
          });
          state.user = res.user;
          msgBox.className = 'success-banner';
          msgBox.textContent = 'Profile and saved shipping address updated.';
          msgBox.style.display = 'block';
          showToast('Profile saved.', 'success');
        } catch (err) {
          msgBox.className = 'error-banner';
          msgBox.textContent = err.message || 'Could not update profile.';
          msgBox.style.display = 'block';
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Changes';
        }
      },
    },
    h('h2', { style: { fontSize: '1.2rem' } }, 'Profile & Default Shipping Address'),
    msgBox,
    h(
      'div',
      { className: 'form-grid' },
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Full Name'), nameInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Phone Number'), phoneInput),
      h('div', { className: 'form-field is-full' }, h('label', { className: 'form-label' }, 'Recipient Name'), fullNameInput),
      h('div', { className: 'form-field is-full' }, h('label', { className: 'form-label' }, 'Street Address'), streetInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'City'), cityInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'State / Region'), stateInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Postal Code'), postalInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Country'), countryInput)
    ),
    h('div', null, saveBtn)
  );
}

function renderAuthForm({ navigate, onAuthSuccess }) {
  const mode = state.authMode || 'login';
  const errorBox = h('div', { className: 'error-banner', style: { display: 'none' } });
  const nameInput = h('input', { className: 'form-input', required: true, placeholder: 'Alex Mercer' });
  const emailInput = h('input', { className: 'form-input', type: 'email', required: true, placeholder: 'you@example.com' });
  const passwordInput = h('input', {
    className: 'form-input',
    type: 'password',
    required: true,
    minLength: mode === 'register' ? '8' : '1',
    placeholder: mode === 'register' ? 'Minimum 8 characters' : 'Enter your password',
  });
  const submitBtn = h(
    'button',
    { type: 'submit', className: 'btn btn-primary btn-full' },
    mode === 'register' ? 'Create Account' : 'Sign In'
  );

  return h(
    'section',
    { className: 'page-section' },
    h(
      'div',
      { className: 'container' },
      h(
        'div',
        { className: 'auth-wrapper panel' },
        h(
          'div',
          { style: { marginBottom: '20px' } },
          h('h1', { style: { fontSize: '1.6rem', marginBottom: '6px' } }, mode === 'register' ? 'Create your account' : 'Sign in to ShopSphere'),
          h('p', { style: { fontSize: '0.875rem', color: 'var(--color-text-secondary)' } }, 'Manage your shopping bag, saved addresses, and order status updates.')
        ),
        h(
          'div',
          { className: 'tab-bar is-full' },
          h(
            'button',
            {
              type: 'button',
              className: `category-tab${mode === 'login' ? ' is-active' : ''}`,
              onClick: () => {
                state.authMode = 'login';
                notify();
              },
            },
            'Sign In'
          ),
          h(
            'button',
            {
              type: 'button',
              className: `category-tab${mode === 'register' ? ' is-active' : ''}`,
              onClick: () => {
                state.authMode = 'register';
                notify();
              },
            },
            'Register'
          )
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
                const res =
                  mode === 'register'
                    ? await api.register({
                        name: nameInput.value.trim(),
                        email: emailInput.value.trim(),
                        password: passwordInput.value,
                      })
                    : await api.login({
                        email: emailInput.value.trim(),
                        password: passwordInput.value,
                      });
                setAuthToken(res.token);
                state.user = res.user;
                await onAuthSuccess();
                showToast(mode === 'register' ? 'Welcome to ShopSphere!' : 'Signed in.', 'success');
                const dest = state.redirectAfterAuth;
                state.redirectAfterAuth = null;
                if (dest) navigate(dest);
                else if (res.user.role === 'admin') navigate('admin');
                else navigate('account');
              } catch (err) {
                errorBox.textContent = err.message || 'Authentication failed.';
                errorBox.style.display = 'block';
                submitBtn.disabled = false;
              }
            },
          },
          errorBox,
          mode === 'register'
            ? h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Full Name'), nameInput)
            : null,
          h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Email Address'), emailInput),
          h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Password'), passwordInput),
          submitBtn
        )
      )
    )
  );
}
