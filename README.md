# Jorzz Aura

Custom storefront + admin for Jorzz Aura. One Next.js 16 app (App Router, Cache Components),
MongoDB, Razorpay. No hosted commerce platform.

```
jorzzaura.com             storefront, checkout, /api/razorpay/webhook
admin.jorzzaura.com/admin admin panel (orders, products), login required
```

## Run locally

```bash
docker compose up -d                 # MongoDB on :27017
cp .env.example .env.local           # fill in ADMIN_SESSION_SECRET (openssl rand -base64 48)
npm install
npm run db:seed                      # indexes + 12 sample products (25 stock each)
npm run admin:create -- you@example.com 'a-long-password'
npm run dev
```

- Store: http://localhost:3000
- Admin: http://admin.localhost:3000/admin (`*.localhost` resolves to 127.0.0.1 in Chrome/Firefox; no hosts file needed)

`next build` reads products from MongoDB to prerender pages, so the DB must be reachable at build time.

## Architecture

| Area | Where |
| --- | --- |
| Host routing + admin gate | `src/proxy.ts` (main host: `/admin/*` → 404; admin host: only `/admin/*`, session required) |
| Admin auth | `src/lib/server/auth.ts`, `src/lib/session-token.ts` (HS256 JWT cookie, host-only), `src/lib/password.ts` (scrypt). 5 failed logins → 15 min lock. Every admin page and Server Action calls `requireAdmin()`; the proxy is not the only check. |
| Catalogue | `src/lib/server/catalog.ts`: `"use cache"` + `cacheTag("products")`, 1h life. Admin saves call `updateTag`, so the store updates immediately. |
| Checkout | `src/app/(shop)/checkout/actions.ts`: zod validation, server-side re-pricing from DB, stock check, Razorpay order creation, signature verification |
| Orders | `src/lib/server/orders.ts`: `markPaid` is idempotent; stock is decremented once per order (`stockCommitted` claim) and never below 0; cancelling in admin restocks |
| Razorpay webhook | `src/app/api/razorpay/webhook/route.ts`: HMAC-verified, handles `payment.captured` / `order.paid`. The source of truth if the customer closes the tab. |
| Brand settings | `src/lib/site.ts` (currency, shipping fee, free-shipping threshold, COD on/off and fee) |
| Categories | Managed in Admin → Categories (`src/lib/server/categories.ts`). The shop lists visible ones that have products. Upgrading an older database: run `npm run db:categories` once before deploying. |
| Collections | `products`, `categories`, `orders`, `admins`, `counters` (order numbers JA1001…). Indexes are created by `npm run db:seed`. |

## Razorpay setup

1. Dashboard → API Keys → put `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` in env (start with `rzp_test_`).
2. Dashboard → Payment capture → **automatic** (orders are marked paid on `payment.captured`).
3. Dashboard → Webhooks → `https://<domain>/api/razorpay/webhook`, events `payment.captured` and `order.paid`, secret → `RAZORPAY_WEBHOOK_SECRET`.

Razorpay is currently switched off: set `razorpayEnabled: true` in `src/lib/site.ts` (and the keys above) to bring it back. Until then orders are saved as awaiting payment, stock is reserved, and you collect by Google Pay and mark them paid in the admin. The WhatsApp number and cash-on-delivery switch are in the same file.

## Deploy

- Point `jorzzaura.com` and `admin.jorzzaura.com` at the same deployment.
- Env: `ADMIN_HOST=admin.jorzzaura.com`, `SITE_URL=https://jorzzaura.com`, plus the Mongo/Razorpay/session vars.
- MongoDB Atlas works as-is. Use a replica set (Atlas default) if you later add multi-document transactions.

## Not built yet

Image upload (the admin takes an image URL; add S3/Cloudinary/R2), order emails/WhatsApp, Shiprocket,
discount codes, GST invoices, customer accounts, search.
