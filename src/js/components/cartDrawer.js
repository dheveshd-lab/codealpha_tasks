import { createProductMedia, formatMoney, h, icon } from '../dom.js';
import { notify, state } from '../state.js';

export function renderCartDrawer({ navigate, onUpdateQty, onRemoveItem, onClearCart }) {
  const { cart, cartOpen, user } = state;

  const close = () => {
    state.cartOpen = false;
    notify();
  };

  const backdrop = h(
    'div',
    {
      className: `drawer-backdrop${cartOpen ? ' is-open' : ''}`,
      'aria-hidden': String(!cartOpen),
      onClick: (e) => {
        if (e.target === backdrop) close();
      },
    }
  );

  const threshold = cart.freeShippingThreshold || 150;
  const remaining = Math.max(0, threshold - (cart.subtotal || 0));
  const progress = Math.min(1, (cart.subtotal || 0) / threshold);

  let bodyContent;
  if (!user) {
    bodyContent = h(
      'div',
      { className: 'state-box', style: { border: '0', paddingBlock: '64px' } },
      h('h3', null, 'Sign in to keep your bag synced'),
      h('p', null, 'Your shopping bag is stored securely on the server so items stay available across sessions and devices.'),
      h(
        'button',
        {
          type: 'button',
          className: 'btn btn-primary',
          onClick: () => {
            state.redirectAfterAuth = null;
            state.authMode = 'login';
            close();
            navigate('account');
          },
        },
        'Sign In or Create Account'
      )
    );
  } else if (!cart.items.length) {
    bodyContent = h(
      'div',
      { className: 'state-box', style: { border: '0', paddingBlock: '64px' } },
      h('h3', null, 'Your bag is empty'),
      h('p', null, 'Explore studio audio, lighting, desk hardware, and everyday carry objects.'),
      h(
        'button',
        {
          type: 'button',
          className: 'btn btn-secondary',
          onClick: () => {
            close();
            navigate('home');
          },
        },
        'Browse Collection'
      )
    );
  } else {
    bodyContent = h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: '18px' } },
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        h(
          'p',
          { style: { fontSize: '0.8125rem', color: 'var(--color-text-secondary)' } },
          remaining > 0
            ? `Add ${formatMoney(remaining)} more for complimentary standard shipping.`
            : 'Complimentary standard shipping unlocked.'
        ),
        h(
          'div',
          { className: 'progress-track' },
          h('div', { className: 'progress-fill', style: { transform: `scaleX(${progress})` } })
        )
      ),
      ...cart.items.map((item) =>
        h(
          'div',
          { className: 'cart-item-row' },
          h(
            'div',
            { className: 'cart-thumb' },
            createProductMedia(item)
          ),
          h(
            'div',
            { className: 'cart-item-info' },
            h(
              'div',
              { className: 'cart-item-top' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'product-title-btn',
                  style: { fontSize: '0.9rem' },
                  onClick: () => {
                    close();
                    navigate('product', item.slug || item.productId);
                  },
                },
                item.name
              ),
              h('span', { className: 'mono', style: { fontSize: '0.85rem' } }, formatMoney(item.lineTotal))
            ),
            h(
              'p',
              { style: { fontSize: '0.75rem', color: 'var(--color-text-muted)' } },
              `${item.selectedFinish} · ${formatMoney(item.unitPrice)} each`
            ),
            item.stockIssue
              ? h('p', { style: { fontSize: '0.75rem', color: 'var(--color-danger)' } }, item.stockIssue)
              : null,
            h(
              'div',
              { className: 'cart-item-actions' },
              h(
                'div',
                { className: 'qty-stepper qty-stepper-sm' },
                h(
                  'button',
                  {
                    type: 'button',
                    'aria-label': `Decrease quantity of ${item.name}`,
                    onClick: () => {
                      if (item.quantity <= 1) onRemoveItem(item);
                      else onUpdateQty(item, item.quantity - 1);
                    },
                  },
                  '−'
                ),
                h('span', null, item.quantity),
                h(
                  'button',
                  {
                    type: 'button',
                    'aria-label': `Increase quantity of ${item.name}`,
                    disabled: item.quantity >= item.stock,
                    onClick: () => onUpdateQty(item, item.quantity + 1),
                  },
                  '+'
                )
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'btn btn-ghost btn-sm',
                  onClick: () => onRemoveItem(item),
                },
                'Remove'
              )
            )
          )
        )
      ),
      h(
        'div',
        { style: { display: 'flex', justifyContent: 'flex-end' } },
        h(
          'button',
          { type: 'button', className: 'btn btn-ghost btn-sm', onClick: onClearCart },
          'Clear Bag'
        )
      )
    );
  }

  const drawer = h(
    'aside',
    { className: 'cart-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Shopping Bag' },
    h(
      'div',
      { className: 'drawer-header' },
      h('h2', { style: { fontSize: '1.15rem', fontWeight: '700' } }, `Shopping Bag (${cart.itemCount || 0})`),
      h(
        'button',
        {
          type: 'button',
          className: 'btn btn-ghost btn-sm',
          'aria-label': 'Close shopping bag',
          onClick: close,
        },
        icon('close', 20)
      )
    ),
    h('div', { className: 'drawer-body' }, bodyContent),
    user && cart.items.length
      ? h(
          'div',
          { className: 'drawer-footer' },
          h('div', { className: 'summary-row' }, h('span', null, 'Subtotal'), h('span', { className: 'mono' }, formatMoney(cart.subtotal))),
          h('div', { className: 'summary-row' }, h('span', null, 'Shipping'), h('span', { className: 'mono' }, cart.shippingCost === 0 ? 'Free' : formatMoney(cart.shippingCost))),
          h('div', { className: 'summary-row' }, h('span', null, 'Estimated Tax (8%)'), h('span', { className: 'mono' }, formatMoney(cart.tax))),
          h('div', { className: 'summary-row is-total' }, h('span', null, 'Total'), h('span', { className: 'mono' }, formatMoney(cart.total))),
          h(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary btn-full',
              disabled: cart.hasStockIssues,
              onClick: () => {
                close();
                navigate('checkout');
              },
            },
            cart.hasStockIssues ? 'Resolve Stock Issue' : 'Proceed to Checkout'
          )
        )
      : null
  );

  backdrop.appendChild(drawer);
  return backdrop;
}
