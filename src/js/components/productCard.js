import { createProductMedia, formatMoney, h, stockMeta } from '../dom.js';

export function renderProductCard(product, navigate, onQuickAdd) {
  const stock = stockMeta(product.stock);
  const outOfStock = product.stock <= 0;

  return h(
    'article',
    { className: 'product-card' },
    h(
      'button',
      {
        type: 'button',
        className: 'product-media',
        'aria-label': `View details for ${product.name}`,
        onClick: () => navigate('product', product.slug || product.id),
      },
      createProductMedia(product)
    ),
    h(
      'div',
      { className: 'product-body' },
      h(
        'div',
        { className: 'product-meta-line' },
        h('span', null, product.category),
        h('span', { className: stock.className }, product.stock <= 0 ? 'Out of stock' : product.stock <= 5 ? `${product.stock} left` : 'In stock')
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'product-title-btn',
          onClick: () => navigate('product', product.slug || product.id),
        },
        product.name
      ),
      h('p', { className: 'product-short' }, product.shortDescription || product.description),
      h(
        'div',
        { className: 'product-footer' },
        h('span', { className: 'product-price' }, formatMoney(product.price)),
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-dark btn-sm',
            disabled: outOfStock,
            onClick: () => onQuickAdd(product),
          },
          outOfStock ? 'Sold Out' : 'Add to Bag'
        )
      )
    )
  );
}
