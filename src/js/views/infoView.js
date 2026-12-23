import { h } from '../dom.js';

const PAGES = {
  shipping: {
    title: 'Shipping & Returns',
    subtitle: 'Clear dispatch windows and straightforward return eligibility.',
    sections: [
      {
        heading: 'Dispatch & Delivery',
        body: 'In-stock ShopSphere orders are prepared within 48 business hours. Orders totaling $150.00 or more qualify automatically for complimentary standard shipping; orders below $150.00 carry a flat $12.00 shipping fee calculated on the server during checkout.',
      },
      {
        heading: '30-Day Returns',
        body: 'Unopened and gently inspected items may be returned within 30 days of delivery. Returned inventory is automatically restored when an order is marked cancelled by an administrator.',
      },
      {
        heading: 'Demo Checkout Notice',
        body: 'ShopSphere operates as a CodeAlpha internship full-stack application. Checkout orders simulate authorization and never bill real cards or dispatch physical parcels.',
      },
    ],
  },
  warranty: {
    title: 'Warranty & Care',
    subtitle: 'Long-term maintenance guidance for aluminum, stoneware, and technical textiles.',
    sections: [
      {
        heading: '2-Year Hardware Coverage',
        body: 'Studio audio, architectural lighting, and mechanical keyboard products carry a 2-year structural and electronics specification warranty against manufacturing defects.',
      },
      {
        heading: 'Material Care',
        body: 'Wipe anodized aluminum gently with a dry microfiber cloth. Hand-wash stoneware vessels with warm water and mild soap; condition oiled walnut handles periodically with food-safe mineral oil.',
      },
    ],
  },
  privacy: {
    title: 'Privacy & Security',
    subtitle: 'How account credentials, shopping bags, and orders are protected.',
    sections: [
      {
        heading: 'Password Hashing & Session Protection',
        body: 'Plaintext passwords are never stored. Customer and administrator passwords are salted and hashed server-side using bcrypt (cost factor 12). Sessions use signed JWT tokens delivered over HttpOnly, SameSite=None, Partitioned cookies and verified in memory.',
      },
      {
        heading: 'Server-Verified Orders & Access Control',
        body: 'Every shopping bag total, stock deduction, and order status check is validated strictly on the Express backend. Customers can access only their own order records, and administrative endpoints enforce role-based authorization.',
      },
      {
        heading: 'Database Configuration',
        body: 'ShopSphere defines full Mongoose models for MongoDB (Users, Products, Carts, Orders) activated automatically when MONGODB_URI is configured, and persists safely in a server-side file store when running without an external database URI.',
      },
    ],
  },
};

export function renderInfoView({ topic, navigate }) {
  const page = PAGES[topic] || PAGES.shipping;
  return h(
    'section',
    { className: 'page-section' },
    h(
      'div',
      { className: 'container', style: { maxWidth: '820px' } },
      h(
        'div',
        { className: 'dashboard-head', style: { marginBottom: '28px' } },
        h('div', null, h('h1', { className: 'section-title' }, page.title), h('p', { className: 'section-subtitle' }, page.subtitle)),
        h('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: () => navigate('home') }, 'Back to Shop')
      ),
      h(
        'div',
        { className: 'panel', style: { display: 'flex', flexDirection: 'column', gap: '24px' } },
        page.sections.map((sec) =>
          h(
            'div',
            { className: 'principle-row' },
            h('h2', { style: { fontSize: '1.15rem', marginBottom: '8px' } }, sec.heading),
            h('p', { style: { color: 'var(--color-text-secondary)', lineHeight: '1.7' } }, sec.body)
          )
        )
      )
    )
  );
}
