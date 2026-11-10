# BÙGÀ — Wear Your Confidence

A responsive fashion storefront with a React/Vite and Bootstrap 5 frontend, an Express API, and a persistent SQLite catalog/order database. The sample catalog is seeded on first start. The API validates checkout and stock on the server and only marks orders paid after Paystack verification.

## Requirements

- Node.js 20.19+ (or 22.12+) and npm
- A Paystack account and secret key to accept payments
- Optional SMTP credentials for transactional emails

## Run locally

1. Install packages: `npm install`
2. Copy `.env.example` to `.env` and set a private admin email/password. Keep the Paystack test key until test payments are complete.
3. In one terminal run the API: `npm run server`.
4. In another terminal run the storefront: `npm run dev`.
5. Open the Vite URL shown in the terminal. The Vite development server proxies `/api` requests to `http://localhost:3000`.

The database is created at `data/buga.sqlite` by default. Override its location with `DATABASE_PATH`; uploaded product images are written to `public/uploads` by default and can be moved with `UPLOADS_DIR`. Do not put database files or uploaded customer/store data in source control; runtime data directories are ignored. Back up the SQLite file and its WAL files together when the app is stopped.

## Configure before launch

- Set `ADMIN_EMAIL` and a long, unique `ADMIN_PASSWORD`. Open `/?admin` to sign in to the protected studio.
- Set `PAYSTACK_SECRET_KEY` on the API host. The server initializes and verifies transactions with Paystack; the browser never handles or stores card details. Checkout returns a clear not-configured response until this is set.
- Set `PUBLIC_URL` to the canonical HTTPS origin of the deployed store.
- Set `VITE_WHATSAPP_NUMBER` in international digits without `+` or spaces, plus `VITE_CONTACT_EMAIL` and `VITE_INSTAGRAM_URL`. These are public values embedded at frontend build time; rebuild after changing them.
- For order emails, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, and `CONTACT_EMAIL`. Payment confirmation remains recorded if the mail provider is unavailable; check server logs and email configuration.
- Delivery fees and the free-shipping threshold are stored in the database and can be changed through the authenticated settings API (`GET/PUT /api/admin/settings`).

## Production build

Run `npm run build`, then `npm start`. The Express server serves `dist/` and the API from the same origin. Use a Node hosting platform that supports a persistent disk for the SQLite database. Example Render setup:

- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Attach a persistent disk mounted at `/var/data`; set `DATABASE_PATH=/var/data/buga.sqlite`.
- Set `UPLOADS_DIR=/var/data/uploads` so admin-uploaded product images survive deployments.
- Configure all server secrets in the host's environment settings, not in the repository. Use a live Paystack secret only after test-mode checkout and payment verification have been tested.
- Point the custom domain's DNS records at the hosting provider, add the domain in its dashboard, and enable its managed TLS/HTTPS certificate. Set `PUBLIC_URL=https://your-domain`.
- Set `NODE_ENV=production` to enable production security headers and secure admin cookies.

SQLite is appropriate for a single application instance with a persistent volume. For horizontally scaled deployments, use a managed PostgreSQL database and update the database adapter before running multiple app instances.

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
