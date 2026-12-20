# VoKi Mini Mart 24/7

A full-stack Point-of-Sale and Admin Portal for a 24/7 Japanese mini-mart and café in Phnom Penh. Built with Laravel 12 and Next.js 16, with dual-currency USD/KHR pricing and Bakong KHQR payments.

![Laravel 12](https://img.shields.io/badge/Laravel-12-FF2D20?style=for-the-badge&logo=laravel&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-5-FF4154?style=for-the-badge&logo=reactquery&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-433E38?style=for-the-badge)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

---

## Key Features

### Staff POS (`/pos/*`)

- **21-item desktop grid** (`3 rows × 7`) with real product photos, in-cart quantity badges, and stock guardrails.
- **One-tap horizontal category pills** and sort controls.
- **Dual-currency cart totals** in USD and live KHR at the store exchange rate (default `4,100`).
- **Hold / Park and Resume orders** stored with Zustand in `localStorage`.
- **USB barcode / SKU scanner** auto-add on `Enter`.
- **Cash (with numpad) and Bakong KHQR checkout**, plus a thermal receipt preview.
- **Topbar shift status indicator dot.**
- **My Shift (`/pos/summary`):** start and end shift cash drawer reconciliation (opening float, expected vs actual cash, variance, handover notes), dual-currency totals, printable Z-Report, and an Order History link.

### Admin Portal (`/admin/*`)

- **Dashboard (`/admin/dashboard`):** sticky quick-jump section navigator, KPI cards with comparison deltas and urgent out-of-stock split, Sales Trend chart with `Line`/`Bar` toggle, Payment Split, Sales by Hour (`Asia/Phnom_Penh`), Category Revenue Share, Top Performers, Recent Orders feed, and Low Stock Alerts with inline Restock.
- **Orders (`/admin/orders`):** filter-synced KPI summary row, searchable floating Cashier dropdown, Order # search, method and time filters, items count column, pagination, receipt viewer, and CSV export.
- **Shifts (`/admin/shifts`):** cash drawer reconciliation log with variance badges and handover notes.
- **Staff (`/admin/staff`):** staff and admin KPIs, Top Performer highlight, Revenue/Orders performance bar chart, Average Order Value, sorting, and one-click order links.
- **Products (`/admin/products`) and Categories (`/admin/categories`):** full catalog CRUD with inventory metrics and category deletion protection.
- **Settings (`/admin/settings`):** store info, live KHR exchange rate, tax rate, low-stock threshold, Bakong KHQR details, and live thermal receipt preview.

---

## Tech Stack & Project Structure

**Backend:** Laravel 12, PHP 8.2+, Sanctum, Bakong KHQR SDK, SQLite (local) or PostgreSQL (production), Cloudinary image uploads.
**Frontend:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, TanStack Query, Zustand, Recharts, Radix UI, Zod.

```text
.
├── backend/                    # Laravel 12 JSON API
│   ├── app/
│   │   ├── Http/Controllers/Api/       # Auth, products, orders, shifts, settings
│   │   ├── Http/Controllers/Api/Admin/ # Analytics, categories, settings
│   │   ├── Models/                     # Product, Category, Order, Shift, Setting...
│   │   └── Services/                   # Checkout, KHQR, analytics, settings, images
│   ├── config/                 # pos.php, cors.php, bakong.php, cloudinary.php
│   ├── database/
│   │   ├── migrations/         # Users, products, orders, categories, settings, shifts
│   │   └── seeders/            # Database, Setting, Category, Product seeders
│   ├── routes/api.php          # Public, authenticated, and admin routes
│   └── .env.example
├── frontend/                   # Next.js 16 App Router
│   ├── app/
│   │   ├── pos/                # POS, order history, My Shift
│   │   ├── admin/              # Dashboard, orders, shifts, staff, products, categories, settings
│   │   ├── api/auth/           # BFF login / logout / expired session routes
│   │   └── api/bff/[...path]/  # Same-origin proxy to the Laravel API
│   ├── components/             # POS, admin, shared and UI components
│   ├── lib/                    # API client, query options, session crypto, env helpers
│   ├── stores/                 # Zustand cart and held-orders stores
│   └── proxy.ts                # Route protection (Next.js proxy/middleware)
└── docs/screenshots/           # README screenshots (placeholders)
```

---

## Local Development Setup

### Prerequisites

- PHP 8.2+ and Composer
- Node.js 20+ and pnpm
- SQLite (default) or PostgreSQL

### Backend (`backend/`)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan serve
```

The API runs at `http://localhost:8000` (`/api/*`).

`php artisan migrate --seed` seeds:

- 1 admin account
- A demo cashier account (non-production only)
- Default store settings
- 5 categories: Foods, Snacks, Skin Care, Desserts, Beverages
- 100 Japanese import products with photos

Optional env values in `backend/.env`:

```env
POS_TIMEZONE=Asia/Phnom_Penh
POS_TAX_RATE=10
POS_KHR_PER_USD=4100
POS_KHR_ROUNDING=100
POS_LOW_STOCK_THRESHOLD=10
POS_QR_TTL_SECONDS=180

BAKONG_TOKEN=
BAKONG_ACCOUNT_ID=
BAKONG_MERCHANT_NAME=
BAKONG_MERCHANT_CITY=
BAKONG_CURRENCY=KHR
```

### Frontend (`frontend/`)

```bash
cd frontend
pnpm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
SESSION_SECRET=replace-with-a-random-string-of-at-least-32-characters
```

Generate a secret with `openssl rand -base64 32`.

Run in development:

```bash
pnpm dev
```

Open `http://localhost:3000`.

Run a production build locally:

```bash
pnpm build && pnpm start
```

`pnpm start` runs in production mode, so `SESSION_SECRET` (32+ characters) is required. Set `SESSION_COOKIE_SECURE=false` only if you test over plain HTTP.

Other scripts:

```bash
pnpm lint
pnpm typecheck
```

---

## Deployment Guide (Vercel + Render)

### Backend on Render

1. Create a **Web Service** and point it to this repository.
2. Set **Root Directory** to `backend`.
3. Use the included `Dockerfile` (PHP 8.4 with `pdo_pgsql` and Swoole) or these commands:
   - **Build:** `composer install --no-dev --optimize-autoloader && php artisan migrate --force`
   - **Start:** `php artisan serve --host=0.0.0.0 --port=$PORT`
4. Set environment variables:

```env
APP_NAME="VoKi Mini Mart 24/7"
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:...            # php artisan key:generate --show
APP_URL=https://your-api.onrender.com

DB_CONNECTION=pgsql           # recommended on Render
DB_HOST=...
DB_PORT=5432
DB_DATABASE=...
DB_USERNAME=...
DB_PASSWORD=...

SANCTUM_STATEFUL_DOMAINS=your-app.vercel.app
```

CORS origins are set in `backend/config/cors.php` (`allowed_origins`). Add your Vercel domain there, or change it to read from an environment variable.

**SQLite vs PostgreSQL on Render:** Render's filesystem is ephemeral. A SQLite file can be lost on redeploy or restart, so use PostgreSQL (or a persistent disk mounted at `backend/database`) for production data.

### Frontend on Vercel

1. Import the repository in Vercel.
2. Set **Root Directory** to `frontend`.
3. Framework preset: **Next.js**. Build command `pnpm build`, output is handled automatically.
4. Set environment variables:

```env
NEXT_PUBLIC_API_URL=https://your-api.onrender.com/api
SESSION_SECRET=<random string of at least 32 characters>
```

`API_URL` (server-only) can also be used instead of `NEXT_PUBLIC_API_URL`. If set, it takes priority.

---

## Default Seeded Accounts

Defined in `backend/database/seeders/DatabaseSeeder.php`. Change them before seeding a real server.

| Role  | Email                 | Password   | Notes                                                                 |
| :---- | :-------------------- | :--------- | :-------------------------------------------------------------------- |
| Admin | `Boing@gmail.com`     | `password` | Override with `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` in `.env` |
| Staff | `cashier@example.com` | `password` | Demo only, created outside `production`                               |

---

## Roadmap

- [ ] Order refunds and void flows
- [ ] Offline-first POS queue with sync
- [ ] Real-time order and stock updates (Laravel Reverb)
- [ ] OpenAPI / Scalar API documentation
- [ ] Automated end-to-end tests for checkout and shift flows

---

## License

This project is licensed under the MIT License. See [backend/LICENSE](backend/LICENSE) for the full text.
