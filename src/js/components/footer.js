import { h } from '../dom.js';

export function renderFooter(navigate, filterCategory) {
  const year = new Date().getFullYear();

  return h(
    'footer',
    { className: 'site-footer' },
    h(
      'div',
      { className: 'container' },
      h(
        'div',
        { className: 'footer-grid' },
        h(
          'div',
          null,
          h('div', { className: 'brand-link', style: { marginBottom: '12px' } }, 'ShopSphere'),
          h(
            'p',
            { style: { fontSize: '0.875rem', color: 'var(--color-text-secondary)', maxWidth: '34ch' } },
            'Curated studio audio, task lighting, desk hardware, stoneware, and commuter carry built for calm everyday utility.'
          )
        ),
        h(
          'div',
          null,
          h('div', { className: 'footer-heading' }, 'Collections'),
          h(
            'div',
            { className: 'footer-links' },
            ['All', 'Audio', 'Lighting', 'Workspace', 'Homeware', 'Carry'].map((cat) =>
              h(
                'button',
                {
                  type: 'button',
                  className: 'footer-link',
                  onClick: () => filterCategory(cat),
                },
                cat === 'All' ? 'All Products' : cat
              )
            )
          )
        ),
        h(
          'div',
          null,
          h('div', { className: 'footer-heading' }, 'Account'),
          h(
            'div',
            { className: 'footer-links' },
            h('button', { type: 'button', className: 'footer-link', onClick: () => navigate('account') }, 'Customer Dashboard'),
            h('button', { type: 'button', className: 'footer-link', onClick: () => navigate('checkout') }, 'Checkout'),
            h('button', { type: 'button', className: 'footer-link', onClick: () => navigate('admin') }, 'Admin Console')
          )
        ),
        h(
          'div',
          null,
          h('div', { className: 'footer-heading' }, 'Information'),
          h(
            'div',
            { className: 'footer-links' },
            h('button', { type: 'button', className: 'footer-link', onClick: () => navigate('info', 'shipping') }, 'Shipping & Returns'),
            h('button', { type: 'button', className: 'footer-link', onClick: () => navigate('info', 'warranty') }, 'Warranty & Care'),
            h('button', { type: 'button', className: 'footer-link', onClick: () => navigate('info', 'privacy') }, 'Privacy & Security')
          )
        )
      ),
      h(
        'div',
        { className: 'footer-bottom' },
        h('span', null, `© ${year} ShopSphere. Built for the CodeAlpha Full Stack Development Internship.`),
        h('span', null, 'Demo checkout environment — no real payment cards are charged.')
      )
    )
  );
}
