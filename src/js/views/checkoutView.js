import { api } from '../api.js';
import { showToast } from '../components/toast.js';
import { formatDate, formatMoney, h } from '../dom.js';
import { notify, resetCartState, state } from '../state.js';

export function renderCheckoutView({ navigate, onRefreshProducts }) {
  const { user, cart, lastOrder } = state;

  if (!user) {
    return h(
      'section',
      { className: 'page-section' },
      h(
        'div',
        { className: 'container' },
        h(
          'div',
          { className: 'state-box' },
          h('h2', null, 'Sign in to complete checkout'),
          h('p', null, 'Checkout requires an authenticated account so your order confirmation and tracking history stay linked securely.'),
          h(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary',
              onClick: () => {
                state.redirectAfterAuth = 'checkout';
                state.authMode = 'login';
                navigate('account');
              },
            },
            'Sign In to Continue'
          )
        )
      )
    );
  }

  // Confirmation view when an order was just placed
  if (lastOrder && state.route.param === 'confirmed') {
    return h(
      'section',
      { className: 'page-section' },
      h(
        'div',
        { className: 'container', style: { maxWidth: '760px' } },
        h(
          'div',
          { className: 'panel', style: { display: 'flex', flexDirection: 'column', gap: '20px' } },
          h(
            'div',
            { className: 'success-banner' },
            `Order ${lastOrder.orderNumber} confirmed — Demo payment reference ${lastOrder.paymentReference}. No real charge was made.`
          ),
          h('h1', { style: { fontSize: '1.85rem' } }, 'Thank you for your order.'),
          h(
            'p',
            { style: { color: 'var(--color-text-secondary)' } },
            `Placed on ${formatDate(lastOrder.createdAt)} · Ship to ${lastOrder.shippingAddress.fullName}, ${lastOrder.shippingAddress.street}, ${lastOrder.shippingAddress.city}, ${lastOrder.shippingAddress.state} ${lastOrder.shippingAddress.postalCode}`
          ),
          h(
            'div',
            { className: 'table-scroll' },
            h(
              'table',
              { className: 'data-table', style: { minWidth: '480px' } },
              h('thead', null, h('tr', null, h('th', null, 'Item'), h('th', null, 'Finish'), h('th', null, 'Qty'), h('th', null, 'Total'))),
              h(
                'tbody',
                null,
                lastOrder.items.map((item) =>
                  h(
                    'tr',
                    null,
                    h('td', null, item.name),
                    h('td', null, item.selectedFinish),
                    h('td', { className: 'mono' }, item.quantity),
                    h('td', { className: 'mono' }, formatMoney(item.lineTotal))
                  )
                )
              )
            )
          ),
          h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '320px', marginLeft: 'auto', width: '100%' } },
            h('div', { className: 'summary-row' }, h('span', null, 'Subtotal'), h('span', { className: 'mono' }, formatMoney(lastOrder.subtotal))),
            h('div', { className: 'summary-row' }, h('span', null, 'Shipping'), h('span', { className: 'mono' }, lastOrder.shippingCost === 0 ? 'Free' : formatMoney(lastOrder.shippingCost))),
            h('div', { className: 'summary-row' }, h('span', null, 'Tax (8%)'), h('span', { className: 'mono' }, formatMoney(lastOrder.tax))),
            h('div', { className: 'summary-row is-total' }, h('span', null, 'Total'), h('span', { className: 'mono' }, formatMoney(lastOrder.total)))
          ),
          h(
            'div',
            { style: { display: 'flex', flexWrap: 'wrap', gap: '12px', paddingTop: '8px' } },
            h(
              'button',
              {
                type: 'button',
                className: 'btn btn-primary',
                onClick: () => {
                  state.accountTab = 'orders';
                  navigate('account');
                },
              },
              'Track Order Status'
            ),
            h('button', { type: 'button', className: 'btn btn-secondary', onClick: () => navigate('home') }, 'Continue Shopping')
          )
        )
      )
    );
  }

  if (!cart.items.length) {
    return h(
      'section',
      { className: 'page-section' },
      h(
        'div',
        { className: 'container' },
        h(
          'div',
          { className: 'state-box' },
          h('h2', null, 'Your shopping bag is empty'),
          h('p', null, 'Add products from the catalog before proceeding to checkout.'),
          h('button', { type: 'button', className: 'btn btn-primary', onClick: () => navigate('home') }, 'Explore Catalog')
        )
      )
    );
  }

  const saved = user.address || {};
  let paymentMethod = 'demo_card';
  const errorBox = h('div', { className: 'error-banner', style: { display: 'none' } });

  const fullNameInput = h('input', { className: 'form-input', required: true, value: saved.fullName || user.name || '' });
  const phoneInput = h('input', { className: 'form-input', required: true, type: 'tel', value: saved.phone || user.phone || '' });
  const streetInput = h('input', { className: 'form-input', required: true, value: saved.street || '' });
  const cityInput = h('input', { className: 'form-input', required: true, value: saved.city || '' });
  const stateInput = h('input', { className: 'form-input', required: true, value: saved.state || '' });
  const postalInput = h('input', { className: 'form-input', required: true, value: saved.postalCode || '' });
  const countryInput = h('input', { className: 'form-input', required: true, value: saved.country || 'United States' });
  const notesInput = h('textarea', { className: 'form-textarea', placeholder: 'Optional delivery notes (e.g., gate code, leave at reception)' });
  const cardLast4Input = h('input', {
    className: 'form-input mono',
    maxLength: '4',
    value: '4242',
    placeholder: '4242',
    'aria-label': 'Demo card last four digits',
  });

  const demoCardFields = h(
    'div',
    { className: 'form-grid', style: { marginBottom: '16px' } },
    h(
      'div',
      { className: 'form-field is-full' },
      h('label', { className: 'form-label' }, 'Simulated Card Suffix (Demo Only — Do Not Enter Real Card Details)'),
      cardLast4Input
    )
  );

  const cardOption = h('label', { className: 'payment-option is-selected' });
  const codOption = h('label', { className: 'payment-option' });
  const cardRadio = h('input', { type: 'radio', name: 'paymentMethod', value: 'demo_card', checked: true });
  const codRadio = h('input', { type: 'radio', name: 'paymentMethod', value: 'demo_cod' });

  const syncPaymentUi = () => {
    cardOption.classList.toggle('is-selected', paymentMethod === 'demo_card');
    codOption.classList.toggle('is-selected', paymentMethod === 'demo_cod');
    demoCardFields.style.display = paymentMethod === 'demo_card' ? 'grid' : 'none';
  };

  cardRadio.addEventListener('change', () => {
    paymentMethod = 'demo_card';
    syncPaymentUi();
  });
  codRadio.addEventListener('change', () => {
    paymentMethod = 'demo_cod';
    syncPaymentUi();
  });

  cardOption.append(
    cardRadio,
    h('div', null, h('strong', { style: { display: 'block', fontSize: '0.9rem' } }, 'Demo Card Payment'), h('span', { style: { fontSize: '0.8rem', color: 'var(--color-text-secondary)' } }, 'Simulated instant authorization. No real banking gateway is connected.'))
  );
  codOption.append(
    codRadio,
    h('div', null, h('strong', { style: { display: 'block', fontSize: '0.9rem' } }, 'Demo Cash on Delivery (COD)'), h('span', { style: { fontSize: '0.8rem', color: 'var(--color-text-secondary)' } }, 'Simulated pay-on-arrival option with order status pending verification.'))
  );

  const submitBtn = h(
    'button',
    { type: 'submit', className: 'btn btn-primary btn-full', disabled: cart.hasStockIssues },
    `Place Demo Order — ${formatMoney(cart.total)}`
  );

  const form = h(
    'form',
    {
      className: 'panel',
      style: { display: 'flex', flexDirection: 'column', gap: '20px' },
      onSubmit: async (e) => {
        e.preventDefault();
        errorBox.style.display = 'none';
        submitBtn.disabled = true;
        submitBtn.textContent = 'Processing order…';

        try {
          const digits = cardLast4Input.value.replace(/\D/g, '').slice(0, 4);
          const payload = {
            shippingAddress: {
              fullName: fullNameInput.value.trim(),
              phone: phoneInput.value.trim(),
              street: streetInput.value.trim(),
              city: cityInput.value.trim(),
              state: stateInput.value.trim(),
              postalCode: postalInput.value.trim(),
              country: countryInput.value.trim(),
            },
            paymentMethod,
            notes: notesInput.value.trim(),
            ...(paymentMethod === 'demo_card' && /^\d{4}$/.test(digits) ? { demoCardLast4: digits } : {}),
          };

          const res = await api.placeOrder(payload);
          state.lastOrder = res.order;
          resetCartState();
          await onRefreshProducts();
          showToast(`Order ${res.order.orderNumber} placed.`, 'success');
          navigate('checkout', 'confirmed');
          notify();
        } catch (err) {
          errorBox.textContent = err.message || 'Could not place order.';
          errorBox.style.display = 'block';
          submitBtn.disabled = false;
          submitBtn.textContent = `Place Demo Order — ${formatMoney(cart.total)}`;
        }
      },
    },
    h('div', { className: 'demo-notice' }, 'Demonstration Payment System: This checkout verifies shipping details and server-side stock atomically, but never collects or charges real payment cards.'),
    errorBox,
    h('h2', { style: { fontSize: '1.2rem' } }, 'Shipping Address'),
    h(
      'div',
      { className: 'form-grid' },
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Recipient Full Name'), fullNameInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Phone Number'), phoneInput),
      h('div', { className: 'form-field is-full' }, h('label', { className: 'form-label' }, 'Street Address'), streetInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'City'), cityInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'State / Province'), stateInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Postal Code'), postalInput),
      h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, 'Country'), countryInput),
      h('div', { className: 'form-field is-full' }, h('label', { className: 'form-label' }, 'Delivery Instructions (optional)'), notesInput)
    ),
    h('h2', { style: { fontSize: '1.2rem', paddingTop: '8px' } }, 'Payment Method (Demo)'),
    h('div', { className: 'payment-option-list' }, cardOption, codOption),
    demoCardFields,
    submitBtn
  );

  const summary = h(
    'aside',
    { className: 'panel panel-tight', style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
    h('h2', { style: { fontSize: '1.15rem' } }, 'Order Summary'),
    h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      cart.items.map((item) =>
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '0.875rem', paddingBottom: '10px', borderBottom: '1px solid var(--color-surface-muted)' } },
          h('div', null, h('div', { style: { fontWeight: '500' } }, `${item.name} × ${item.quantity}`), h('div', { style: { fontSize: '0.75rem', color: 'var(--color-text-muted)' } }, item.selectedFinish)),
          h('span', { className: 'mono' }, formatMoney(item.lineTotal))
        )
      )
    ),
    h('div', { className: 'summary-row' }, h('span', null, 'Subtotal'), h('span', { className: 'mono' }, formatMoney(cart.subtotal))),
    h('div', { className: 'summary-row' }, h('span', null, 'Shipping'), h('span', { className: 'mono' }, cart.shippingCost === 0 ? 'Free' : formatMoney(cart.shippingCost))),
    h('div', { className: 'summary-row' }, h('span', null, 'Estimated Tax (8%)'), h('span', { className: 'mono' }, formatMoney(cart.tax))),
    h('div', { className: 'summary-row is-total' }, h('span', null, 'Final Total'), h('span', { className: 'mono' }, formatMoney(cart.total))),
    cart.hasStockIssues
      ? h('div', { className: 'error-banner' }, 'Please resolve stock issues in your bag before placing this order.')
      : null
  );

  return h(
    'section',
    { className: 'page-section' },
    h(
      'div',
      { className: 'container' },
      h(
        'div',
        { className: 'dashboard-head', style: { marginBottom: '28px' } },
        h('div', null, h('h1', { className: 'section-title' }, 'Checkout'), h('p', { className: 'section-subtitle' }, 'Review your shipping details and simulated payment method.')),
        h('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => { state.cartOpen = true; notify(); } }, 'Edit Bag')
      ),
      h('div', { className: 'checkout-grid' }, form, summary)
    )
  );
}
