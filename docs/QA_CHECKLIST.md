# Manual QA checklist (Steps 1 to 4)

Tick each box. "Expected" is what must happen. Anything else is a bug: note the order id, the time and the browser console.

## 0. Setup
- [ ] `backend/.env`: Cloudinary credentials, real Bakong token and account (`BAKONG_*`), `ADMIN_EMAIL` / `ADMIN_PASSWORD`, `APP_TIMEZONE`/`POS_TIMEZONE=Asia/Phnom_Penh`.
- [ ] `cd backend && php artisan migrate --seed && php artisan serve`
- [ ] `frontend/.env.local`: `API_URL=http://localhost:8000/api`, `SESSION_SECRET` (32+ chars), `NEXT_PUBLIC_DEMO_LOGINS=true` (test only).
- [ ] Test the production build, not just dev: `pnpm typecheck && pnpm lint && pnpm build && pnpm start`. Over plain http also set `SESSION_COOKIE_SECURE=false`.
- [ ] Use two browsers (or one normal + one private window): one admin, one cashier.

## 1. Auth, roles and deactivation
- [ ] `/login` has no sign-up link. Wrong password: "Incorrect email or password". Invalid email: inline field error.
- [ ] Admin logs in and lands on `/admin`. Cashier lands on `/pos`.
- [ ] Cashier opens `/admin/products` and is sent to `/pos`. Logged-out `/pos` goes to `/login`.
- [ ] DevTools > Application: cookie `pos_session` is HttpOnly. localStorage holds at most `pos-receipt-format`. No token anywhere in storage.
- [ ] Admin deactivates the cashier while the cashier is on the register: the cashier's next action returns them to `/login?expired=1`.
- [ ] A deactivated cashier signing in sees the "Account deactivated" banner. Re-activate afterwards.
- [ ] Logout clears the cookie. Back button then `/pos` goes to `/login`.

## 2. Products and Cloudinary images (admin)
- [ ] Create a product with a JPG under 2 MB, category and stock. Expected: appears in the list with the photo. The image URL starts with `https://res.cloudinary.com/`. It appears on the POS menu.
- [ ] Create with a `.gif` or `.pdf`: client error "Only .jpg, .png and .webp". Over 2 MB: "2 MB or smaller".
- [ ] Edit without a new photo (price/stock only): saved, photo unchanged.
- [ ] Edit with a new photo: the photo changes and the old asset is removed in the Cloudinary console.
- [ ] Search, category filter, sort and "Low stock only" work. Pagination works with more than 15 products.
- [ ] Delete a product that has past orders: gone from the list and the POS, old receipts still show its name.

## 3. Categories (admin, Products > Categories)
- [ ] Add, rename, delete. Duplicate name shows an error. Product counts are right.
- [ ] Delete a category that has products: they become "None" and stay in the catalog.
- [ ] The POS category tabs update after a reload.

## 4. Cash checkout (cashier)
- [ ] Tap products: quantity caps at stock, "Max in cart" shows. `/` focuses search, `+` / `-` adjust the highlighted line, `Escape` clears search.
- [ ] Pay Cash: quote total and KHR match the cart. Quick-cash buttons and change due are right. Less than the total is blocked.
- [ ] Complete: receipt opens, cart empties, stock drops on the menu and the product list.
- [ ] Stock conflict: with the modal open, buy the last unit from another browser, then complete. Expected: "Not enough stock", the cart is adjusted, menu badges refresh at once.
- [ ] Price conflict: change a product's price in admin, then open Pay Cash. Expected: amber "Prices or stock changed" notice and the new total.

## 5. Real Bakong KHQR
- [ ] Pay Bakong KHQR: QR, riel amount and a 3:00 countdown show.
- [ ] Scan with a Bakong-enabled app and pay. Expected: within about 3 to 6 seconds the modal closes, the receipt opens, the cart empties, stock drops.
- [ ] Expiry: generate a QR, do not pay, wait for 0:00. Expected: "QR code expired", cart kept. "Generate New QR" gives a fresh code. Paying the old QR must not complete anything.
- [ ] Cancel: generate a QR, click Cancel Payment. Expected: back to the register with the cart intact. The order shows as cancelled in Orders.
- [ ] Race: pay, and click Cancel at the same moment. Expected: the receipt opens (ALREADY_PAID), never a lost payment.
- [ ] Stop the backend while a QR is open: the red connection banner appears. Start it again and click Retry: it clears.

## 6. Staff management (admin)
- [ ] Create a cashier: password mismatch and under-8-character errors show. A duplicate email shows a server error.
- [ ] Edit name, email and role. Your own row cannot be deactivated or demoted and has no Delete button.
- [ ] Reset password: the cashier is signed out everywhere and can log in with the new password only.
- [ ] Delete a cashier who has sales: "Cannot delete: has sales" with "Deactivate instead" (409 `USER_HAS_ORDERS`). Delete a brand-new cashier with no sales: it works.

## 7. Dashboard and analytics (timezone `Asia/Phnom_Penh`)
- [ ] Today / Week / Month / All Time tiles match the Orders page totals. Average order value = revenue / orders.
- [ ] Around local midnight: an order at 00:05 (UTC+7) counts as the new day, one at 23:55 as the old day.
- [ ] Sales trend: 7 / 30 / 90 days and a custom range. Over 366 days is rejected. Tooltip dates are local days.
- [ ] Top products, categories and staff follow the period switch. "Uncategorized" appears for products without a category.
- [ ] Low stock tile and table: Restock adds units and the tile count updates. The tile link opens Products filtered to low stock.
- [ ] Admin Orders: filter by cashier, date and payment method. View Receipt works.

## 8. Receipt printing
- [ ] Receipt > Print Receipt (80 mm): in the print dialog choose your receipt printer, paper "80 mm roll" (or 80 x 297 mm), margins "None", scale 100%. Preview shows only the receipt, narrow, monospaced, amounts aligned right. No header, sidebar, buttons or toasts.
- [ ] Switch to A4 / standard and print: a centred, larger receipt on A4. The choice is remembered after reload.
- [ ] On a real 80 mm thermal printer: no cut-off text, no blank pages.
- [ ] Copy and `.txt` produce the plain text receipt (42 columns). Totals match the screen.
- [ ] Open a receipt from Order History and from the admin Orders page: same output.

## 9. Errors and resilience
- [ ] Unknown URL (for example `/nope`) shows the 404 page.
- [ ] Turn the network off in DevTools: the "You are offline" banner shows. Back on: Retry clears it.
- [ ] Route changes show a skeleton, never a blank white page (try Slow 3G).
- [ ] Console has no red errors during the whole pass.

## Known limits
- Laravel sees every request from the Next server's IP. Configure Laravel trusted proxies, otherwise the login limit (10 per minute) is shared by all users.
- No Content-Security-Policy yet (only basic security headers). Add one once the production domains are known.
