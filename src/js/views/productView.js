import { api } from '../api.js';
import { renderProductCard } from '../components/productCard.js';
import { createProductMedia, formatMoney, h, stockMeta } from '../dom.js';

export function renderProductView({ idOrSlug, navigate, onAddItem }) {
  const container = h(
    'section',
    { className: 'page-section' },
    h(
      'div',
      { className: 'container' },
      h(
        'div',
        { className: 'state-box' },
        h('div', { className: 'spinner', 'aria-hidden': 'true' }),
        h('p', null, 'Loading product specifications…')
      )
    )
  );

  api
    .getProduct(idOrSlug)
    .then(({ product, related }) => {
      if (!document.body.contains(container)) return;
      let selectedFinish = product.finishOptions?.[0] || 'Standard';
      let quantity = 1;
      const stock = stockMeta(product.stock);
      const outOfStock = product.stock <= 0;

      const finishButtons = [];
      const qtySpan = h('span', null, String(quantity));
      const incBtn = h('button', {
        type: 'button',
        'aria-label': 'Increase quantity',
        disabled: outOfStock || quantity >= product.stock,
        onClick: () => {
          if (quantity < product.stock) {
            quantity += 1;
            qtySpan.textContent = String(quantity);
            incBtn.disabled = quantity >= product.stock;
            decBtn.disabled = quantity <= 1;
          }
        },
      }, '+');
      const decBtn = h('button', {
        type: 'button',
        'aria-label': 'Decrease quantity',
        disabled: true,
        onClick: () => {
          if (quantity > 1) {
            quantity -= 1;
            qtySpan.textContent = String(quantity);
            decBtn.disabled = quantity <= 1;
            incBtn.disabled = quantity >= product.stock;
          }
        },
      }, '−');

      const finishGrid = h(
        'div',
        { className: 'finish-grid' },
        (product.finishOptions?.length ? product.finishOptions : ['Standard']).map((opt, idx) => {
          const btn = h(
            'button',
            {
              type: 'button',
              className: `finish-btn${idx === 0 ? ' is-active' : ''}`,
              onClick: () => {
                selectedFinish = opt;
                finishButtons.forEach((b) => b.classList.remove('is-active'));
                btn.classList.add('is-active');
              },
            },
            opt
          );
          finishButtons.push(btn);
          return btn;
        })
      );

      const addBtn = h(
        'button',
        {
          type: 'button',
          className: 'btn btn-primary btn-full',
          disabled: outOfStock,
          onClick: async () => {
            addBtn.disabled = true;
            const prev = addBtn.textContent;
            addBtn.textContent = 'Adding…';
            try {
              await onAddItem(product, quantity, selectedFinish);
            } finally {
              addBtn.disabled = outOfStock;
              addBtn.textContent = prev;
            }
          },
        },
        outOfStock ? 'Currently Out of Stock' : `Add to Bag — ${formatMoney(product.price)}`
      );

      const specsTable = product.specs?.length
        ? h(
            'div',
            null,
            h('span', { className: 'option-group-label' }, 'Specifications'),
            h(
              'table',
              { className: 'spec-table' },
              h(
                'tbody',
                null,
                product.specs.map((spec) =>
                  h('tr', null, h('th', null, spec.label), h('td', null, spec.value))
                )
              )
            )
          )
        : null;

      const content = h(
        'div',
        { className: 'container' },
        h(
          'div',
          { className: 'breadcrumb' },
          h('button', { type: 'button', onClick: () => navigate('home') }, 'Shop'),
          h('span', null, '/'),
          h('span', null, product.category),
          h('span', null, '/'),
          h('span', { style: { color: 'var(--color-text)' } }, product.name)
        ),
        h(
          'div',
          { className: 'pdp-grid' },
          h('div', { className: 'pdp-gallery' }, createProductMedia(product)),
          h(
            'div',
            { className: 'pdp-module' },
            h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-text-muted)' } },
                h('span', null, `${product.brand} · ${product.category}`),
                h('span', { className: 'mono' }, product.sku)
              ),
              h('h1', { style: { fontSize: 'clamp(1.5rem, 2.5vw, 2rem)', lineHeight: '1.18' } }, product.name),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'baseline', gap: '16px', paddingTop: '4px' } },
                h('span', { className: 'pdp-price' }, formatMoney(product.price)),
                h('span', { className: stock.className, style: { fontSize: '0.8125rem', fontWeight: '500' } }, stock.label)
              )
            ),
            h('p', { className: 'pdp-description' }, product.description),
            h('div', null, h('span', { className: 'option-group-label' }, 'Finish'), finishGrid),
            h(
              'div',
              { className: 'pdp-buy-row' },
              h('div', { className: 'qty-stepper' }, decBtn, qtySpan, incBtn),
              addBtn
            ),
            h(
              'div',
              { style: { fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'flex', flexWrap: 'wrap', gap: '10px' } },
              h('span', null, 'Free shipping over $150'),
              h('span', { 'aria-hidden': 'true' }, '·'),
              h('span', null, '30-day returns'),
              h('span', { 'aria-hidden': 'true' }, '·'),
              h('span', null, 'Demo checkout')
            ),
            specsTable
          )
        ),
        related?.length
          ? h(
              'div',
              { className: 'related-block' },
              h('h2', { style: { fontSize: '1.35rem', marginBottom: '24px' } }, `More in ${product.category}`),
              h(
                'div',
                { className: 'product-grid' },
                related.map((item) => renderProductCard(item, navigate, (p) => onAddItem(p, 1, p.finishOptions?.[0] || 'Standard')))
              )
            )
          : null
      );

      container.replaceChildren(content);
    })
    .catch((err) => {
      if (!document.body.contains(container)) return;
      container.replaceChildren(
        h(
          'div',
          { className: 'container' },
          h(
            'div',
            { className: 'state-box' },
            h('h3', null, 'Product unavailable'),
            h('p', null, err.message || 'We could not find that product.'),
            h('button', { type: 'button', className: 'btn btn-secondary', onClick: () => navigate('home') }, 'Back to Shop')
          )
        )
      );
    });

  return container;
}
