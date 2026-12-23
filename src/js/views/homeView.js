import { renderProductCard } from '../components/productCard.js';
import { h, icon } from '../dom.js';
import { state } from '../state.js';

const HERO_IMAGE = '/src/assets/images/hero_editorial_desk_1798023744986.jpg';

export function renderHomeView({ navigate, onQuickAdd, onFilterChange, onResetFilters, scrollToCatalog }) {
  const { products, productsLoading, productsError, categories, filters } = state;

  const allCategoryNames = ['All', ...categories.map((c) => c.name)];
  let searchTimer = null;

  const hero = h(
    'section',
    { className: 'hero-section' },
    h(
      'div',
      { className: 'container hero-grid' },
      h(
        'div',
        { className: 'hero-copy' },
        h('p', { className: 'hero-kicker' }, 'ShopSphere · Edition 04 Collection'),
        h('h1', { className: 'hero-title' }, 'Thoughtful objects for focused spaces.'),
        h(
          'p',
          { className: 'hero-subtitle' },
          'Precision audio hardware, architectural lighting, mechanical desk tools, and everyday carry — machined to last and dispatched within 48 hours.'
        ),
        h(
          'div',
          { className: 'hero-cta-row' },
          h(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary',
              onClick: scrollToCatalog,
            },
            'Shop Collection',
            icon('arrowRight', 16)
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'hero-text-link',
              onClick: () => {
                onFilterChange({ category: 'Audio' });
                scrollToCatalog();
              },
            },
            'Explore Audio'
          )
        ),
        h(
          'div',
          { className: 'hero-meta-line' },
          h('span', null, 'Free shipping over $150'),
          h('span', { 'aria-hidden': 'true' }, '·'),
          h('span', null, '30-day returns'),
          h('span', { 'aria-hidden': 'true' }, '·'),
          h('span', null, 'Live inventory tracking')
        )
      ),
      h(
        'div',
        { className: 'hero-media-frame' },
        h('img', {
          src: HERO_IMAGE,
          alt: 'Minimalist sunlit concrete desk with brushed aluminum speaker, matte charcoal task lamp, and stoneware pour-over vessel',
          className: 'hero-media-img',
          referrerPolicy: 'no-referrer',
        })
      )
    )
  );

  const searchInput = h('input', {
    type: 'search',
    className: 'search-input',
    placeholder: 'Search products or SKU',
    value: filters.search,
    'aria-label': 'Search products',
    onInput: (e) => {
      const value = e.target.value;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        onFilterChange({ search: value });
      }, 220);
    },
  });

  const sortSelect = h(
    'select',
    {
      className: 'select-input',
      'aria-label': 'Sort products',
      value: filters.sort,
      onChange: (e) => onFilterChange({ sort: e.target.value }),
    },
    h('option', { value: 'featured', selected: filters.sort === 'featured' }, 'Sort: Featured'),
    h('option', { value: 'price_asc', selected: filters.sort === 'price_asc' }, 'Price: Low to High'),
    h('option', { value: 'price_desc', selected: filters.sort === 'price_desc' }, 'Price: High to Low'),
    h('option', { value: 'newest', selected: filters.sort === 'newest' }, 'Newest Arrivals'),
    h('option', { value: 'name_asc', selected: filters.sort === 'name_asc' }, 'Name: A to Z')
  );

  const catalogToolbar = h(
    'div',
    { className: 'catalog-toolbar' },
    h(
      'div',
      { className: 'category-tabs', role: 'tablist', 'aria-label': 'Product categories' },
      allCategoryNames.map((cat) =>
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            'aria-selected': String(filters.category === cat),
            className: `category-tab${filters.category === cat ? ' is-active' : ''}`,
            onClick: () => onFilterChange({ category: cat }),
          },
          cat
        )
      )
    ),
    h(
      'div',
      { className: 'toolbar-controls' },
      h('div', { className: 'search-box' }, icon('search', 16), searchInput),
      sortSelect,
      h(
        'label',
        { className: 'checkbox-label' },
        h('input', {
          type: 'checkbox',
          checked: filters.inStock,
          onChange: (e) => onFilterChange({ inStock: e.target.checked }),
        }),
        h('span', null, 'In stock only')
      )
    )
  );

  let gridArea;
  if (productsLoading) {
    gridArea = h(
      'div',
      { className: 'state-box' },
      h('div', { className: 'spinner', 'aria-hidden': 'true' }),
      h('p', null, 'Loading catalog from ShopSphere server…')
    );
  } else if (productsError) {
    gridArea = h(
      'div',
      { className: 'state-box' },
      h('h3', null, 'Unable to load products'),
      h('p', null, productsError),
      h('button', { type: 'button', className: 'btn btn-secondary', onClick: () => onFilterChange({}) }, 'Retry')
    );
  } else if (!products.length) {
    gridArea = h(
      'div',
      { className: 'state-box' },
      h('h3', null, 'No matching products'),
      h('p', null, 'Try clearing your search term or selecting a different category.'),
      h('button', { type: 'button', className: 'btn btn-secondary', onClick: onResetFilters }, 'Reset Filters')
    );
  } else {
    gridArea = h(
      'div',
      { className: 'product-grid' },
      products.map((product) => renderProductCard(product, navigate, onQuickAdd))
    );
  }

  const catalog = h(
    'section',
    { id: 'catalog-section', className: 'catalog-section' },
    h(
      'div',
      { className: 'container' },
      h(
        'div',
        { className: 'section-header-row' },
        h(
          'div',
          null,
          h('h2', { className: 'section-title' }, 'Curated Catalog'),
          h(
            'p',
            { className: 'section-subtitle' },
            `${products.length} product${products.length === 1 ? '' : 's'} shown${filters.category !== 'All' ? ` in ${filters.category}` : ''}`
          )
        )
      ),
      catalogToolbar,
      gridArea
    )
  );

  const story = h(
    'section',
    { className: 'story-section' },
    h(
      'div',
      { className: 'container story-grid' },
      h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '20px' } },
        h('h2', { className: 'section-title' }, 'Built around durable materials and transparent fulfillment.'),
        h(
          'p',
          { style: { color: 'var(--color-text-secondary)', maxWidth: '54ch' } },
          'Every item in ShopSphere is specified for daily longevity—bead-blasted aluminum, high-fired stoneware, PFC-free recycled canvas, and serviceable hardware—backed by real-time inventory checks before every order is confirmed.'
        ),
        h(
          'div',
          { className: 'story-metrics' },
          h('div', null, h('div', { className: 'metric-value tabular' }, '48 hrs'), h('div', { className: 'metric-label' }, 'Standard dispatch window')),
          h('div', null, h('div', { className: 'metric-value tabular' }, '30 days'), h('div', { className: 'metric-label' }, 'Hassle-free returns')),
          h('div', null, h('div', { className: 'metric-value tabular' }, '2 yrs'), h('div', { className: 'metric-label' }, 'Hardware coverage'))
        )
      ),
      h(
        'div',
        { className: 'story-principles' },
        h(
          'div',
          { className: 'principle-row' },
          h('h3', null, '01. Server-verified stock & totals'),
          h('p', null, 'Shopping bags, pricing, taxes, and stock reservations are validated on the Express backend during checkout—never trusted from browser state.')
        ),
        h(
          'div',
          { className: 'principle-row' },
          h('h3', null, '02. Persistent account history'),
          h('p', null, 'Customer profiles, saved shipping addresses, shopping bags, and step-by-step order status timelines stay synced to your account.')
        ),
        h(
          'div',
          { className: 'principle-row' },
          h('h3', null, '03. Transparent demo checkout'),
          h('p', null, 'Simulated card and Cash on Delivery options let you exercise the full order placement lifecycle with zero real payment processing.')
        )
      )
    )
  );

  const frag = document.createDocumentFragment();
  frag.appendChild(hero);
  frag.appendChild(catalog);
  frag.appendChild(story);
  return frag;
}
