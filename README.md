# BÙGÀ — Wear Your Confidence

A responsive fashion storefront with a React/Vite and Bootstrap 5 frontend, an Express API, and a MongoDB Atlas catalog/order database. The sample catalog is seeded on first start. The API validates checkout and stock on the server and only marks orders paid after Paystack verification.

## Requirements

- Node.js 20.19+ (or 22.12+) and npm
- A Paystack account and secret key to accept payments
- Optional SMTP credentials for transactional emails

## Run locally

1. Install packages: `npm install`
2. Copy `.env.example` to `.env`, set `MONGO_URI` and a private admin email/password. Keep the Paystack test key until test payments are complete.
3. In one terminal run the API: `npm run server`.
4. In another terminal run the storefront: `npm run dev`.
5. Open the Vite URL shown in the terminal. The Vite development server proxies `/api` requests to `http://localhost:3000`.

The backend connects to MongoDB Atlas using `MONGO_URI` and uses the `buga` database by default (override with `MONGODB_DB`). It creates the required collections and indexes and seeds the sample catalog only when the products collection is empty. Uploaded product images are written to `public/uploads` by default and can be moved with `UPLOADS_DIR`. Keep the URI private and out of source control.

## Configure before launch

- Set `ADMIN_EMAIL` and a long, unique `ADMIN_PASSWORD`. Open `/?admin` to sign in to the protected studio.
- Set `PAYSTACK_SECRET_KEY` on the API host. The server initializes and verifies transactions with Paystack; the browser never handles or stores card details. Checkout returns a clear not-configured response until this is set.
- Set `PUBLIC_URL` to the canonical HTTPS origin of the deployed store.
- Set `VITE_WHATSAPP_NUMBER` in international digits without `+` or spaces, plus `VITE_CONTACT_EMAIL` and `VITE_INSTAGRAM_URL`. These are public values embedded at frontend build time; rebuild after changing them.
- For order emails, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, and `CONTACT_EMAIL`. Payment confirmation remains recorded if the mail provider is unavailable; check server logs and email configuration.
- Delivery fees and the free-shipping threshold are stored in the database and can be changed through the authenticated settings API (`GET/PUT /api/admin/settings`).

## Production build

Run `npm run build`, then `npm start`. The Express server serves `dist/` and the API from the same origin. Use a Node hosting platform connected to your MongoDB Atlas cluster. Example Render setup:

- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Add `MONGO_URI` as a private environment variable and set `MONGODB_DB=buga`.
- If admins upload product images, attach a persistent disk at `/var/data` and set `UPLOADS_DIR=/var/data/uploads` so those files survive deployments.
- Configure all server secrets in the host's environment settings, not in the repository. Use a live Paystack secret only after test-mode checkout and payment verification have been tested.
- Point the custom domain's DNS records at the hosting provider, add the domain in its dashboard, and enable its managed TLS/HTTPS certificate. Set `PUBLIC_URL=https://your-domain`.
- Set `NODE_ENV=production` to enable production security headers and secure admin cookies.

MongoDB Atlas stores the catalog, orders, admin sessions, settings, contacts, and newsletter subscriptions. For production, keep `MONGO_URI` in the hosting provider’s private environment settings. Uploaded files still need durable storage in production.

## Implemented features

- Editorial home page, product search/category filters/sorting, product options, ready-to-wear and made-to-order labels, responsive bag saved in local storage, contact and consent-based newsletter forms.
- Server-side catalog, contact and subscriber storage, shipping settings, protected admin login, product create/update/archive APIs, order status and sales/inventory statistics APIs.
- Server-side Paystack transaction initialization and verification, server-side price/stock validation, unique order references, idempotent stock decrement, and optional order confirmation email.
- Floating WhatsApp links and configurable storefront contact details.

## Operational notes

- The sample products and imagery are placeholders; replace product descriptions, imagery, pricing, policies, and brand contact details before launch.
- The default WhatsApp link is configured for `+234 701 156 8822`. Set `VITE_WHATSAPP_NUMBER` to update it.
- Test successful, declined, interrupted, and repeated Paystack callbacks with Paystack test mode. Inspect `payment_review` orders and resolve them with the customer if stock changes between checkout and payment.
- Keep backups of the persistent database and rotate admin/payment/mail credentials if they are exposed.
