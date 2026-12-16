# POS API contract (v2)

Base URL: `{NEXT_PUBLIC_API_URL}` = `http://localhost:8000/api`. Auth: `Authorization: Bearer <token>` from `POST /user/login`.
Always send `Accept: application/json`.

## Conventions

| | |
|---|---|
| Success | `{ "status": "success", "message": string, "data": { ... } }` |
| Error | `{ "status": "error", "message": string, "code"?: string, "data"?: {...} }` |
| Validation (422) | Laravel default: `{ "message": string, "errors": { "field": ["msg"] } }` |
| 401 | not logged in / bad token. 403 = not allowed, or `code: "ACCOUNT_DEACTIVATED"`. 404 = `Resource not found.` |
| Pagination | `data.pagination = { current_page, last_page, per_page, total, from, to }` |
| Money | USD as JSON numbers (`4.5`). `total_khr` is an integer (riel). |
| Dates | ISO 8601 strings. Day/week/month boundaries use `POS_TIMEZONE` (default `Asia/Phnom_Penh`). |

Two exceptions to the envelope, kept for compatibility: `GET /user` returns the bare user object, and the login 401/403 also carry `error`.

## Types

```ts
type Role = "admin" | "staff";
interface User { id: number; name: string; email: string; role: Role; is_active: boolean;
  completed_orders_count?: number; completed_revenue?: number; // only on GET /users
  created_at: string; updated_at: string }
interface Category { id: number; name: string; slug: string; products_count?: number }
interface Product { id: number; name: string; description: string | null; price: number;
  image_url: string | null; stock_quantity: number; is_low_stock: boolean;
  category_id: number | null; category: { id: number; name: string; slug: string } | null;
  created_at: string; updated_at: string }
type OrderStatus = "pending" | "completed" | "cancelled";
type PaymentMethod = "cash" | "khqr";
interface OrderItem { product_id: number; name: string | null; image_url: string | null;
  quantity: number; price_at_sale: number; line_total: number }
interface Order { id: number; status: OrderStatus; payment_method: PaymentMethod;
  sub_total_price: number; tax_rate: number; tax_amount: number; total_price: number;
  total_khr: number | null; exchange_rate: number | null;
  cash_tendered: number | null; change_due: number | null;
  md5: string | null; qr_payload: string | null;          // only while a KHQR order is pending
  expires_at: string | null; paid_at: string | null; created_at: string;
  cashier?: { id: number; name: string }; items?: OrderItem[] }
```

## Auth (any user)

| | |
|---|---|
| `POST /user/login` `{email, password}` | 200 `data: { user: User, token }`. 401 wrong credentials. 403 `ACCOUNT_DEACTIVATED`. Limited to 10/min. |
| `GET /user` | bare `User`. 60/min. |
| `POST /user/logout` | revokes only the current token. |

## Catalog

| | |
|---|---|
| `GET /products` (public) | `?search=&category_id=&category=<slug>&in_stock=1&low_stock=1&sort=newest\|name\|price_asc\|price_desc\|stock_asc&page=&per_page=` (default 10, max 100). `data: { products: Product[], pagination }` |
| `GET /products/{id}` (public) | `data.product` |
| `POST /products` (admin) | multipart/JSON: `name*, price*, description, stock_quantity, category_id, image_url` (file jpg/png/webp, **max 2 MB**). 201 `data.product` |
| `POST /products/{id}` + `_method=PUT` (admin) | **use this when uploading an image** (PHP cannot read multipart PUT). Partial updates: only sent fields change. `PATCH`/`PUT` with JSON also work without an image. |
| `DELETE /products/{id}` (admin) | soft delete; past orders keep the product. |
| `GET /categories` (public) | `data.categories` (with `products_count`) |
| `POST /categories`, `PUT /categories/{id}`, `DELETE /categories/{id}` (admin) | `{name}` |

Staff calling a write route get **403**.

## Checkout (the cart lives on the client)

Every call sends `items: [{ product_id, quantity }]`. The server re-prices from the database: **never send prices**.
Duplicate product lines are merged.

| | |
|---|---|
| `POST /orders/quote` `{items}` | 200 `data: { items[{product_id,name,image_url,quantity,price,line_total,stock_quantity}], sub_total_price, tax_rate, tax_amount, total_price, total_khr, exchange_rate }` |
| `POST /orders/checkout/cash` `{items, cash_tendered}` | 201 `data.order` (status `completed`, `change_due`). 422 if cash is below the total (`errors.cash_tendered`). |
| `POST /orders/checkout/qr` `{items}` | 201 `data: { order, qr, md5, amount_khr, expires_at }`. Order is `pending`; stock is only taken when paid. Render `qr` as the QR code. Older pending QRs of the same cashier are cancelled. 502 `KHQR_UNAVAILABLE` if Bakong is down. |
| `GET /orders/{id}` | **Poll this** every ~3 s. For a pending KHQR order the server asks Bakong and settles it. Stop when `data.order.status` is `completed` (or `cancelled` = expired/cancelled). Idempotent. |
| `POST /orders/checkout/qr/verify` `{order_id}` or `{md5}` | same as polling: 200 `data: { paid: boolean, order }` |
| `POST /orders/checkout/qr/cancel` `{order_id}` | 200 `data.order` (idempotent). 409 `ALREADY_PAID` if the customer already paid. |

Stock problems on any checkout/quote: **422** `{ code: "INSUFFICIENT_STOCK", data: { items: [{product_id, product_name, requested, available}] } }`.
A product deleted meanwhile: 422 `errors["items.0.product_id"]`. Quote/checkout are limited to 30/min.

KHQR amount = `total_khr` (USD total x `POS_KHR_PER_USD`, rounded up to the next `POS_KHR_ROUNDING` riel).

## Orders & staff daily summary (any user; staff see only their own)

| | |
|---|---|
| `GET /orders` | `?status=completed(default)\|pending\|cancelled\|all&date=Y-m-d&payment_method=&user_id=(admin)&page=&per_page=`. Empty = 200 with `orders: []`. |
| `GET /orders/daily-summary` | `?date=Y-m-d` (default today) `&user_id=` (admin only). `data: { date, timezone, cashier, total_revenue, orders_count, average_order_value, by_method: { cash: {orders, revenue}, khqr: {orders, revenue} }, recent_orders: Order[10] }` |

## Staff management (admin)

| | |
|---|---|
| `GET /users` | `?role=staff(default)\|admin\|all&is_active=&search=&page=&per_page=` -> `data: { users: User[], pagination }` (with `completed_orders_count`, `completed_revenue`) |
| `POST /users` `{name, email, password, password_confirmation, role?}` | 201 `data.user`. Password min 8. No token is returned. (`POST /user/register` is a legacy alias.) |
| `PATCH /users/{id}` `{name?, email?, role?, is_active?}` | Deactivating revokes all tokens. 403 `SELF_PROTECTION` for your own account. |
| `POST /users/{id}/reset-password` `{password, password_confirmation}` | signs the user out everywhere |
| `DELETE /users/{id}` | 409 `USER_HAS_ORDERS` if they have sales: deactivate instead. |

## Admin analytics (admin only, completed orders only)

| | |
|---|---|
| `GET /admin/analytics/summary` | `data: { timezone, periods: { day\|week\|month: { from, to, revenue, orders, average_order_value } }, totals: { revenue, orders, staff, products, low_stock_products, inventory_value, low_stock_threshold } }`. Week starts Monday. |
| `GET /admin/analytics/sales-series` | `?from=Y-m-d&to=Y-m-d` (default last 30 days, max 366) -> `data.series: [{date, revenue, orders}]`, zero-filled |
| `GET /admin/analytics/top-products` | `?period=day\|week\|month(default)\|all&limit=5` -> `data.products: [{product_id,name,image_url,quantity_sold,revenue}]` |
| `GET /admin/analytics/top-categories` | same params -> `data.categories: [{category_id|null,name,quantity_sold,revenue}]` ("Uncategorized" = null id) |
| `GET /admin/analytics/top-staff` | `limit` default 3 -> `data.staff: [{user_id,name,email,orders,revenue}]` |
| `GET /admin/analytics/low-stock` | `?threshold=10&limit=20` -> `data.products: Product[]` (lowest stock first) |

## Deprecated (still served)

`/carts*` and `GET /orders/summary` (server-side cart). The POS no longer needs them.
