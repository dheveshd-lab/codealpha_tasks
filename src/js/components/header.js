import { h, icon } from '../dom.js';
import { notify, state } from '../state.js';

export function renderHeader(navigate, scrollToCatalog) {
  const activeName = state.route.name;
  const bagCount = state.cart.itemCount || 0;

  const navItems = [
    {
      label: 'Shop',
      active: activeName === 'home' || activeName === 'product',
      onClick: () => {
        state.mobileNavOpen = false;
        navigate('home');
      },
    },
    {
      label: 'Categories',
      active: false,
      onClick: () => {
        state.mobileNavOpen = false;
        scrollToCatalog();
      },
    },
    {
      label: state.user ? 'Account' : 'Sign In',
      active: activeName === 'account',
      onClick: () => {
        state.mobileNavOpen = false;
        navigate('account');
      },
    },
    {
      label: 'Admin',
      active: activeName === 'admin',
      onClick: () => {
        state.mobileNavOpen = false;
        navigate('admin');
      },
    },
  ];

  const desktopNav = h(
    'nav',
    { className: 'primary-nav', 'aria-label': 'Primary' },
    navItems.map((item) =>
      h(
        'button',
        {
          type: 'button',
          className: `nav-link${item.active ? ' is-active' : ''}`,
          onClick: item.onClick,
        },
        item.label
      )
    )
  );

  const mobilePanel = h(
    'nav',
    { className: `mobile-nav-panel${state.mobileNavOpen ? ' is-open' : ''}`, 'aria-label': 'Mobile' },
    navItems.map((item) =>
      h(
        'button',
        {
          type: 'button',
          className: `mobile-nav-link nav-link${item.active ? ' is-active' : ''}`,
          style: { textAlign: 'left', width: '100%' },
          onClick: item.onClick,
        },
        item.label
      )
    )
  );

  const header = h(
    'header',
    { className: 'site-header' },
    h(
      'div',
      { className: 'container header-inner' },
      h(
        'a',
        {
          href: '#/',
          className: 'brand-link',
          onClick: (e) => {
            e.preventDefault();
            state.mobileNavOpen = false;
            navigate('home');
          },
        },
        'ShopSphere'
      ),
      desktopNav,
      h(
        'div',
        { className: 'header-actions' },
        h(
          'button',
          {
            type: 'button',
            className: 'bag-button tabular',
            'aria-label': `Open shopping bag with ${bagCount} items`,
            onClick: () => {
              state.cartOpen = true;
              notify();
            },
          },
          icon('bag', 16),
          h('span', null, bagCount > 0 ? `Bag (${bagCount})` : 'Bag')
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'mobile-menu-btn',
            'aria-label': state.mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu',
            'aria-expanded': String(state.mobileNavOpen),
            onClick: () => {
              state.mobileNavOpen = !state.mobileNavOpen;
              notify();
            },
          },
          icon(state.mobileNavOpen ? 'close' : 'menu', 20)
        )
      )
    )
  );

  const wrapper = document.createDocumentFragment();
  wrapper.appendChild(header);
  wrapper.appendChild(mobilePanel);
  return wrapper;
}
