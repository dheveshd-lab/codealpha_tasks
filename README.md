# CodeAlpha_ShopSphere

ShopSphere is a complete full-stack e-commerce web application built for the **CodeAlpha Full Stack Development Internship**. It pairs a semantic **HTML5, CSS3, and Vanilla JavaScript** storefront with a **Node.js, Express.js, Mongoose/MongoDB, JWT, and bcrypt** REST API.

---

## Features

### Customer Storefront
- Editorial landing page, responsive navigation bar, product category filters, search, price sorting, and in-stock toggle.
- Dedicated product detail pages with finish selection, specifications table, live stock availability, and related items.
- Persistent server-side shopping bag (add, remove, increment/decrement quantity, free-shipping progress bar, subtotal/tax/total calculation).
- Customer registration, sign in/out, bcrypt password hashing, JWT session cookies, profile management, and saved shipping address.
- Checkout with shipping form, clearly labeled **Demonstration Payment System** (Demo Card / Demo Cash on Delivery), atomic stock reservation, order confirmation receipt, and full order status tracking timeline.

### Administrator Console
- Protected via server-side JWT + role-based access control (`role: 'admin'`).
- First-run admin setup form when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are unset (locks permanently once claimed).
- Overview dashboard with live revenue, orders, catalog count, customer count, 7-day SVG revenue chart, category revenue bars, and low-stock alerts.
- Full Product CRUD (add, edit, delete, toggle featured/visibility) with real image file uploads (`POST /api/admin/uploads`) and safe URL previews.
- Order management table with status filter, status updates, detail modal, and automatic inventory restocking when an order is cancelled.
- Registered customers directory with order counts and total spend.

---

## Project Structure

```text
CodeAlpha_ShopSphere/
├── index.html                  # Semantic HTML5 application shell
├── server.ts                   # Express entry point (API + safe uploads + Vite/static serving)
├── server/
│   ├── config/
│   │   ├── env.ts              # Environment configuration
│   │   └── database.ts         # MongoDB/Mongoose connection manager
│   ├── models/
│   │   ├── User.ts             # Mongoose User schema
│   │   ├── Product.ts          # Mongoose Product schema
│   │   ├── Cart.ts             # Mongoose Cart schema
│   │   └── Order.ts            # Mongoose Order schema
│   ├── repositories/
│   │   ├── types.ts            # Shared repository interfaces
│   │   ├── seedData.ts         # Initial curated ShopSphere catalog
│   │   └── store.ts            # Unified MongoDB + persistent file-store adapter
│   ├── middleware/
│   │   ├── auth.ts             # JWT verification, HttpOnly cookie, CSRF & RBAC guards
│   │   ├── rateLimit.ts        # Auth endpoint rate limiter
│   │   ├── upload.ts           # Multer image upload validation & path confinement
│   │   └── errorHandler.ts     # Centralized error handling
│   ├── controllers/            # Route handlers (auth, products, cart, orders, admin)
│   ├── routes/                 # Modular Express REST routes
│   └── utils/                  # Zod validation schemas & helpers
├── src/
│   ├── styles/
│   │   ├── tokens.css          # CSS3 design tokens
│   │   └── main.css            # Responsive commercial stylesheet
│   ├── js/
│   │   ├── app.js              # SPA router & bootstrap
│   │   ├── api.js              # REST API client
│   │   ├── dom.js              # XSS-safe DOM helper, icons & SVG studio plates
│   │   ├── state.js            # Reactive state store
│   │   ├── components/         # Header, footer, cart drawer, product card, toast
│   │   └── views/              # Home, product detail, checkout, account, admin, info
│   └── assets/images/          # Generated studio product & hero photography
├── .env.example
├── .gitignore
└── package.json
```

---

## REST API Overview

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a customer account (always assigns `customer` role) |
| `POST` | `/api/auth/login` | Public | Sign in and receive JWT + HttpOnly session cookie |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/admin/status` | Public | Check whether one-time admin setup is required |
| `POST` | `/api/auth/admin/setup` | One-time | Claim the initial admin account (locks after creation) |
| `GET` | `/api/auth/me` | Authenticated | Fetch active user session |
| `PUT` | `/api/auth/profile` | Authenticated | Update name, phone, and saved shipping address |
| `GET` | `/api/products` | Public | List/search/filter/sort active products |
| `GET` | `/api/products/categories` | Public | List product categories and counts |
| `GET` | `/api/products/:idOrSlug` | Public | Product details and related items |
| `GET` | `/api/cart` | Authenticated | Retrieve persistent server-side bag & totals |
| `POST` | `/api/cart/items` | Authenticated | Add product to bag (stock validated) |
| `PUT` | `/api/cart/items/:productId` | Authenticated | Update item quantity (stock validated) |
| `DELETE` | `/api/cart/items/:productId` | Authenticated | Remove item from bag |
| `DELETE` | `/api/cart` | Authenticated | Clear shopping bag |
| `POST` | `/api/orders` | Authenticated | Place order with atomic stock deduction & server totals |
| `GET` | `/api/orders` | Authenticated | List current user's order history |
| `GET` | `/api/orders/:id` | Owner / Admin | View single order (ownership verified) |
| `GET` | `/api/admin/stats` | Admin | Sales metrics, category breakdown, 7-day trend, low stock |
| `GET` | `/api/admin/customers` | Admin | Registered customer directory and spend totals |
| `GET` | `/api/admin/orders` | Admin | List all customer orders (filterable by status) |
| `PATCH` | `/api/admin/orders/:id/status` | Admin | Update order status (auto-restocks on `cancelled`) |
| `GET` | `/api/admin/products` | Admin | List all products including hidden items |
| `POST` | `/api/admin/products` | Admin | Create new product |
| `PUT` | `/api/admin/products/:id` | Admin | Edit existing product |
| `DELETE` | `/api/admin/products/:id` | Admin | Delete product |
| `POST` | `/api/admin/uploads` | Admin | Upload JPEG/PNG/WebP/GIF product image (max 3 MB) |

---

## Database & Persistence

- **MongoDB / Mongoose (Primary)**: Set `MONGODB_URI` in `.env` (or your hosting Secrets panel) to connect directly to MongoDB Atlas or a local MongoDB instance using the Mongoose schemas in `server/models/`.
- **Preview / Local Fallback**: When `MONGODB_URI` is unset (such as in a fresh container preview), the backend automatically runs against a persistent server-side file database (`data/shopsphere-store.json`) with identical validation, bcrypt hashing, JWT auth, and atomic stock checks.

---

## Installation & Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env and add MONGODB_URI, optional ADMIN_EMAIL, ADMIN_PASSWORD, and JWT_SECRET

# 3. Run in development mode (http://localhost:3000)
npm run dev

# 4. Build frontend for production
npm run build

# 5. Start production server
NODE_ENV=production npm start
```

---

## Environment Variables

| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | No | Server port (defaults to `3000`) |
| `MONGODB_URI` | Recommended | MongoDB connection string (Atlas or local) |
| `JWT_SECRET` | Recommended in production | Signing secret for JWT tokens (falls back to a random in-memory secret per boot if omitted) |
| `ADMIN_EMAIL` | Optional | Dedicated admin login email (overrides claimed setup account) |
| `ADMIN_PASSWORD` | Optional | Dedicated admin login password |
| `CORS_ORIGINS` | Optional | Comma-separated origins allowed for cross-origin API calls |

---

## Deployment Notes

- Build the frontend bundle with `npm run build` and start Express with `NODE_ENV=production npm start` (serving `dist/` and `/api/*` on `PORT`).
- Provision MongoDB Atlas and configure `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your platform's environment settings before going live.
- Note that ShopSphere uses a **simulated demo payment system** (`Demo Card` and `Demo Cash on Delivery`) — do not enter real card information.
