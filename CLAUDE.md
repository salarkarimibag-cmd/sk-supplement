# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

- `npm run dev` — start the dev server (http://localhost:3000)
- `npm run build` — production build
- `npm run start` — run the production build
- `npm run lint` — lint with ESLint (flat config in `eslint.config.mjs`, extends `eslint-config-next`)
- `npm run typecheck` — generate the route types (`next typegen`), then type-check with `tsc --noEmit`
- `npm test` — run the Vitest unit test suite once
- `npm run test:watch` — run Vitest in watch mode
- `npm run test:db` — run the `*.db.test.ts` tests against a throwaway in-memory MongoDB replica set (`vitest.db.config.mts`; the first run downloads MongoDB)

- `npm run seed*` / `npm run set-admin <email>` / `npm run normalize-emails` / `npm run reset-ratings-and-sales` — one-off scripts in `scripts/`; they load `.env.local`, so they hit the dev database unless `MONGODB_DB` is set in the shell
- `npm run backup-db -- [database]` / `npm run restore-db -- <folder> <database>` — back up a database into the git-ignored `backups/` (customer data: never commit it) and restore one into a new, empty database

Tests are unit tests for pure logic in `src/lib/*.ts` (colocated as `*.test.ts`) — no database or browser involved (`db.test.ts` mocks mongoose). Code whose correctness depends on the database itself (transactions, conditional updates racing each other) is tested in `*.db.test.ts` instead, which `npm test` skips and `npm run test:db` runs against a real replica set (see `src/lib/orderTransactions.db.test.ts`). CI (`.github/workflows/ci.yml`) runs lint, the type check and both test suites. The Node version is pinned in `package.json` `engines` (`22.x`); Vercel builds with it, so change it together with `node-version` in both workflows. `npm run typecheck` runs `next typegen` before `tsc`, since `PageProps<"/route">` types are generated.

Before calling a change done, run `npm run lint`, `npm run typecheck` and `npm test` locally (plus `npm run test:db` when order, payment or stock code changed, and `npm run build` when routes, types or config changed) — don't leave failures for CI to find.

## Git workflow

Vercel deploys `master` straight to the live site, so never commit or push to `master` directly.

- `git fetch origin`, then branch from `origin/master` (not the local `master`, which may be stale).
- Push the branch → check its Vercel Preview → open a PR; the user merges it on GitHub.
- Local dev and Preview use the `sk-supplement-dev` database; Production uses `sk-supplement`.

Several Claude sessions often work on this repo at once, and a folder has only one working tree: a branch switch or an uncommitted change in it affects every session using that folder. So each task gets its own worktree:

- Start in a new worktree, not the main `sk-supplement` folder: `git worktree add ../sk-supplement-<topic> -b <branch> origin/master`, then edit and run everything there. It has no `node_modules` or `.env.local` yet: run `npm install` and copy `.env.local` from the main folder.
- Stage only the files your task changed (`git add <paths>`, never `git add -A` or `git add .`). Changes you didn't make belong to someone else: leave them alone and tell the user.
- Once the PR is merged, remove the worktree with `git worktree remove ../sk-supplement-<topic>`.

## Environment variables

Set in `.env.local` (locally) and in Vercel. Never commit their values.

- `MONGODB_URI`, `MONGODB_DB` — database connection and name (see Architecture)
- `SESSION_SECRET` — signs the JWT session cookie (`src/lib/auth.ts`)
- `ZARINPAL_MERCHANT_ID`, `ZARINPAL_SANDBOX` — gateway credentials; sandbox is on unless set to `"false"`
- `CARD_NUMBER`, `CARD_HOLDER`, `CARD_BANK` — the card shown for card-to-card payment (`src/lib/cardPayment.ts`)
- `NEXT_PUBLIC_SITE_URL` — public site URL (`src/lib/site.ts`)
- `RESEND_API_KEY`, `EMAIL_FROM` — Resend email sending (`src/lib/email.ts`); unset, development prints emails to the terminal instead
- `CRON_SECRET` — Vercel sends it to the daily `/api/cron/reconcile` run (schedule in `vercel.json`); unset, that route refuses every request
- `ALERT_EMAIL` — where server errors and failed background emails (order, password reset) are reported, at most once an hour per error (`src/lib/alerts.ts`); unset, nothing is sent
- `NEXT_PUBLIC_SALES_OPEN` — `"true"` opens the shop; unset, prices show «به زودی» and cart/checkout/payment APIs are closed (`src/lib/sales.ts`). Inlined at build time, so redeploy after changing it

## Architecture

SK Supplement — a Persian (RTL, `lang="fa"`) online supplement store. Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, MongoDB via Mongoose, zod for validation. Path alias `@/*` maps to `./src/*`.

- `src/app/` — pages and route handlers (`api/`). `admin/` pages are gated by `requireAdmin()` (404 for non-admins) and `api/admin/` routes by `requireAdminApi()` (401 not logged in, 403 not admin), both in `src/lib/auth.ts` (JWT session cookie via `jose`). Sessions last 30 days (7 for admins) and are revoked by a password reset or "sign out of every device" (`src/lib/sessionRules.ts`).
- `src/models/` — Mongoose schemas (Product, Order, DiscountCode, User, …). `src/lib/db.ts` caches the connection; `MONGODB_DB` selects the database (`sk-supplement-dev` for local and Preview, default `sk-supplement` in Production).
- `src/lib/` — server logic and pure helpers. Keep pure logic (pricing, discounts, order status rules, validation schemas) in DB-free modules so it stays unit-testable. A module that holds secrets or server-only work (`auth.ts`, `email.ts`, `zarinpal.ts`) starts with `import "server-only"`, so a client component importing it fails the build (Vitest stubs it: `src/test/serverOnly.ts`). Not `db.ts`, which the `scripts/` run outside Next.

Checkout and money rules (keep these intact):

- The server prices every order: clients send only product ids, quantities and a discount code (`src/lib/orderDraft.ts` → `priceCart`, `checkDiscount`). Never trust prices or totals from the request.
- Payment methods: ZarinPal (`/api/payment` → `/checkout/callback`, `src/lib/zarinpal.ts`) and card-to-card (`/api/payment/card`, admin verifies). Allowed admin status changes per method live in `src/lib/orderStatus.ts`. The callback's `Status` query parameter is never proof of payment either way: a ZarinPal order is failed only when ZarinPal says so (verify, or `inquireZarinPalPayment` when `Status` isn't `OK`) or after a day unpaid (`reconcileZarinPalOrders`), and stays pending while ZarinPal can't be asked.
- Status changes use a conditional update (filter on the current status) so each transition happens once; side effects (stock, discount usage) run only when that update succeeded, via `onOrderPaid` / `onOrderCancelled` in `src/lib/orderLifecycle.ts`. The update and its side effects run in one `withTransaction` (`src/lib/db.ts`), with its `session` passed to every query, one query at a time (no `Promise.all`), and no emails inside (send them after it returns).
- The newsletter is double opt-in (`src/lib/newsletter.ts`): a sign-up stays pending, with a `confirmTokenHash`, until its emailed link is used, and is deleted if the link expires. Anything that emails subscribers must skip pending ones.
- Public forms are rate-limited with `src/lib/rateLimit.ts` (ip + visitor cookie). The ip comes from `x-forwarded-for`, which only Vercel makes trustworthy: moving off Vercel means changing `getClientIp` first.
- Exact stock is business data: anything that hands stock to the browser (a client component prop, a public API) passes it through `shopperStock` (`src/lib/stock.ts`). Admin pages show the real count.
- Prices are stored and shown in Toman; ZarinPal takes Rial, converted only inside `src/lib/zarinpal.ts`.

API route handlers (`src/app/api/**/route.ts`):

- Check access first: `const admin = await requireAdminApi(); if (admin instanceof Response) return admin;` in `api/admin/`, `getSessionUser()` where the data belongs to a customer.
- Treat input as untrusted. Read the body with `await request.json().catch(() => null)`, validate it (prefer a zod schema in `src/lib/`), and check `_id` params with `isValidObjectId` before querying — bad input must get a 4xx, never a 500.
- Errors are `Response.json({ message: "…" }, { status })` with a Persian message and a fitting status (400 invalid, 401 not logged in, 403 logged in but not allowed, 404 not found, 409 conflict, 429 rate-limited).
- `src/proxy.ts` refuses a POST, PATCH or DELETE to `/api/` whose `Origin` isn't this site (CSRF; `src/lib/sameOrigin.ts`). A route meant to be called from another site (e.g. a payment gateway's webhook) has to be let through there.
- Use the existing helpers: `escapeRegex` for user text inside `$regex`, `getSafeRedirectPath` for `?next=`-style redirects, `toSetAndUnset` (`src/lib/mongoUpdate.ts`) for partial updates that may clear fields.

Models: documents already in the database won't have a newly added field, so make it optional (or write a migration script in `scripts/`). Then update everything that writes it — the admin form, the API validation and the seed scripts.

## UI conventions

- Components live in `src/components/<area>/<Name>/index.tsx`.
- Components are Server Components by default; add `"use client"` only when they need state, effects, event handlers or browser APIs.
- Dark mode is class-based (`.dark` on `<html>`, `@custom-variant dark` in `src/app/globals.css`). Give new UI `dark:` colors and check it in both themes.
- RTL: in new or edited UI, prefer logical Tailwind utilities (`ms-*`/`me-*`, `ps-*`/`pe-*`, `start-*`/`end-*`, `text-start`) over `ml-*`/`mr-*`, `left-*`/`right-*`, so spacing follows the reading direction.
- Format numbers and prices for display with `toLocaleString("fa-IR")` (Persian digits), e.g. `{price.toLocaleString("fa-IR")} تومان`.
- User-facing text is in Persian.

## Working with this user

- The user is learning web development and wrote this project themselves.
- Whenever you make a change, explain it fully and in detail: what you changed, why, and what concept or standard it relates to. Do not just make the edit silently.
- Write clean, standard, idiomatic code (consistent with Next.js/React/TypeScript conventions and this repo's ESLint config).
- Keep changes surgical: change only what the task needs. Don't reformat or rewrite unrelated code; if you notice a problem in it, just tell the user.
- Ask a question only when a request is ambiguous enough that two readings would lead to different work. Otherwise state your assumption in the explanation and continue.
