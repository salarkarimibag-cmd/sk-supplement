# SK Supplement

An online store for sports supplements, built with Next.js (App Router), TypeScript, Tailwind CSS v4, and MongoDB via Mongoose. The storefront is in Persian (RTL).

## Tech stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4
- **Database:** MongoDB (via Mongoose) — Atlas or any MongoDB instance
- **Auth:** Session cookies signed with `jose` (JWT), passwords hashed with `bcryptjs`
- **Payments:** ZarinPal
- **Forms:** `react-hook-form` + `zod` (customer-facing forms only; admin forms use plain controlled state)

## Getting started

### 1. Install dependencies

Use Node.js 22 (the `engines` field in `package.json`; CI and Vercel use the same version).

```bash
npm install
```

### 2. Set up environment variables

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

| Variable | Description |
| --- | --- |
| `MONGODB_URI` | Connection string from MongoDB Atlas (Atlas → Connect → Drivers), or any MongoDB instance. |
| `SESSION_SECRET` | Signs login session cookies. Generate one with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ZARINPAL_MERCHANT_ID` | Your ZarinPal merchant id. Leave empty to see a clear "not configured" error instead of a silent failure. |
| `ZARINPAL_SANDBOX` | `true` (default) hits ZarinPal's sandbox — safe for testing, no real money moves. Set to `false` once you have a real merchant id to go live. |
| `NEXT_PUBLIC_SITE_URL` | Used for SEO metadata (sitemap, robots.txt, canonical/Open Graph URLs). Use `http://localhost:3000` in development and `https://sksupplement.shop` in production. |
| `NEXT_PUBLIC_SALES_OPEN` | `true` opens the shop. Unset, prices show «به زودی» and the cart, checkout and payment APIs are closed. Inlined at build time, so redeploy after changing it. |
| `RESEND_API_KEY`, `EMAIL_FROM` | [Resend](https://resend.com) credentials for emails such as password reset links. Leave empty in development to print emails to the terminal instead. |
| `CRON_SECRET` | Lets Vercel run the daily ZarinPal reconcile (`vercel.json`). A random string of at least 16 characters, generated like `SESSION_SECRET`. Production only; without it the route refuses every request. |
| `ALERT_EMAIL` | Where server errors are emailed, at most once an hour per error. Production only, as it needs `RESEND_API_KEY`; unset, nothing is sent. |

### 3. Seed the database

Run these once against a fresh database (each is safe to re-run — they upsert, not duplicate):

```bash
npm run seed:brand-products # products
npm run seed:categories   # category content (title, description, banner)
npm run seed:blogs        # blog posts
npm run seed:discounts    # discount codes (WELCOME10, SK50000)
```

### 4. Create an admin account

Register a normal account through `/account/register`, then promote it to admin:

```bash
npm run set-admin -- you@example.com
```

Admin-only pages (`/admin/products`, `/admin/discounts`) require logging in with that account. If you were already logged in when you ran this, log out and back in.

### 5. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | Lint with ESLint |
| `npm test` | Run the Vitest unit test suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:db` | Run the database tests against a throwaway in-memory MongoDB (downloads MongoDB on first run) |
| `npm run seed:brand-products` | Seed products |
| `npm run seed:categories` | Seed category content |
| `npm run seed:blogs` | Seed blog posts |
| `npm run seed:discounts` | Seed discount codes |
| `npm run set-admin -- <email>` | Promote a registered user to admin |
| `npm run backup-db -- [database]` | Copy a database (default: `MONGODB_DB` from `.env.local`) into the git-ignored `backups/` folder |
| `npm run restore-db -- <folder> <database>` | Load a backup into a new, empty database (refuses one that has collections) |

## Testing

Unit tests (Vitest) cover pure logic in `src/lib/*.ts` — things like discount calculation, product sorting/filtering, and IP parsing — colocated as `*.test.ts` next to the code they test. No database, server, or browser is involved. There's no end-to-end or component test coverage yet.

Database tests (`*.db.test.ts`, run with `npm run test:db`) check the order, payment and stock code against a real MongoDB replica set started in memory for the run: transactions roll back on failure, and concurrent requests count an order once.

GitHub Actions runs `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:db` (`.github/workflows/ci.yml`) on every pull request to `master`.

Another workflow (`.github/workflows/backup.yml`) backs up the production database every night, encrypts it and keeps 14 days of backups as workflow artifacts. It needs the `MONGODB_URI` and `BACKUP_PASSPHRASE` repository secrets; restore steps are in the file's header comment.

## Notes

- Contact form submissions and newsletter signups can be viewed and deleted at `/admin/messages` and `/admin/subscribers`, but nothing sends an email/SMS notification when a new one comes in yet.
- Product images are plain paths into `/public/images/` (e.g. `/images/whey.webp`) — there's no file upload; the admin product form takes a text field for the image path.
- Before going live: set `ZARINPAL_SANDBOX=false` with a real merchant id, `NEXT_PUBLIC_SITE_URL=https://sksupplement.shop` is already set in the committed `.env.production`; don't copy your development `.env.local` to the server as-is, since `.env.local` takes precedence over `.env.production` and would override it with `localhost`.
- Customer reviews are moderated at `/admin/reviews`. Unapproved reviews are automatically deleted 30 days after submission (a MongoDB TTL index on `Review.createdAt`) so a stale/unmoderated queue doesn't pile up — approved reviews are kept indefinitely.
