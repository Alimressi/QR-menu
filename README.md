# QR Menu — [qr-menu.az](https://qr-menu.az)

[![CI](https://github.com/Alimressi/QR-menu/actions/workflows/ci.yml/badge.svg)](https://github.com/Alimressi/QR-menu/actions/workflows/ci.yml)
[![Live](https://img.shields.io/badge/live-qr--menu.az-c8a24e?style=flat-square)](https://qr-menu.az)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Neon_Postgres-4169E1?style=flat-square&logo=postgresql&logoColor=white)

A multi-tenant QR menu and table-ordering platform for restaurants. Guests scan the code on their table, read the menu in Azerbaijani, Russian or English and order from the table; staff see the order within seconds. **Six venues in Baku run on it in production.**

Each venue gets it turnkey: the menu, a theme in its brand colours, and printed per-table QR stands designed to match the venue's style.

<p align="center">
  <a href="https://qr-menu.az"><img src=".github/screenshots/landing.jpg" width="250" alt="qr-menu.az landing page"></a>
  &nbsp;
  <a href="https://qr-menu.az/lumiere"><img src=".github/screenshots/qr-lumiere.jpg" width="250" alt="Lumière demo menu"></a>
  &nbsp;
  <a href="https://qr-menu.az/uzbechka"><img src=".github/screenshots/qr-uzbechka.jpg" width="250" alt="Uzbechka restaurant menu"></a>
</p>

<p align="center"><a href="https://qr-menu.az/lumiere"><b>Open the live demo →</b></a></p>

## Features

**For guests**
- Menu in **AZ / RU / EN** — the guest picks the language
- Cart, order from the table, call a waiter
- Each venue has its own theme: colours, logo, photo or text-only menu

**For the venue**
- Live order board: *new → preparing → ready → paid*, waiter calls
- Edit dishes, prices, categories, photos and "sold out" — the menu updates within a minute
- Signed per-table QR codes, printed on table stands designed in the venue's style
- Menu view statistics

**For the platform owner**
- Super-admin panel: onboard venues, set their admin accounts, suspend and resume subscriptions
- Paste a menu as plain text (from a PDF, Word file or OCR) and it is parsed into categories and dishes

## Architecture

```mermaid
flowchart LR
  guest["Guest phone<br/>scans table QR"] -->|signed table key| app
  staff["Venue admin"] -->|HMAC session cookie| app
  owner["Super admin"] -->|HMAC session cookie| app
  app["Next.js app<br/>Cloudflare Workers"] -->|Prisma + Neon adapter| db[("Neon Postgres")]
  app -->|dish photos, stat events| r2[("Cloudflare R2")]
  monitor["Monitor Worker<br/>(cron)"] -->|probes every menu| app
  monitor -->|drains stats, writes menu snapshots| r2
  monitor -->|batched stat writes| db
  monitor -->|alerts| tg["Telegram"]
```

## Engineering highlights

Most of these came out of real production incidents.

- **Uptime watchdog.** A separate Worker probes every guest menu on a schedule, several times per run, and alerts to Telegram. It exists because one day the menus failed about 9 requests in 20 and nobody noticed; it also sends a weekly "all good" so silence never means "the monitor is dead".
- **Menus survive a database outage.** The monitor keeps a last-known-good snapshot of every menu in R2. When Neon was down for five and a half hours, guests would otherwise have seen an empty menu.
- **Cheap analytics on a serverless database.** Neon bills by the time the database is awake, so menu-view counters go to a tiny R2 buffer first and are written to Postgres in batches instead of waking the database on every tap.
- **Tenant isolation by construction.** The session cookie is an HMAC-signed token carrying the role and, for a venue admin, its `restaurantId`. Every write route derives the tenant from that signed session; an id in a request body may only match it, never replace it (`resolveTenantScope` / `requireTenantScope` in `src/lib/auth.ts`).
- **QR trust boundary.** Static paper QR codes carry a signed per-table key; scanning issues a signed session token that closes once the order is paid.
- **Safe uploads.** Images are limited to 8 MB and JPEG/PNG/WebP/AVIF, verified by magic bytes. SVG is rejected because it is executable markup and would be a stored-XSS vector on the guest menu.
- **Suspension without data loss.** Pausing a venue's subscription never deletes its menu, photos or theme; switching it back on is a single field change.
- **Backups you own.** Besides Neon's point-in-time restore, `npm run backup` exports the whole database to a timestamped JSON file.

## Quality checks

`npm run check` runs everything: typecheck, lint and nine check suites.

| Suite | What it guards |
|---|---|
| auth | session token integrity, tenant scoping |
| qr tokens | table keys and QR session tokens, expiry, tampering |
| media | upload validation, R2 keys |
| menu import | the plain-text menu parser |
| stats buffer | event buffering and draining |
| subscription | paid / suspended states |
| menu queries · snapshot · orders | real queries against a database |

The suites that need no database — **139 assertions** plus typecheck and lint — run on every push and pull request in [GitHub Actions](https://github.com/Alimressi/QR-menu/actions/workflows/ci.yml) via `npm run check:ci`. The three database suites run locally against a Neon branch.

## Tech stack

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS 4
- **Backend:** Next.js route handlers (26 API routes), Prisma 6
- **Data:** Neon Postgres, Cloudflare R2
- **Hosting:** Cloudflare Workers via OpenNext; a second Worker for monitoring

## Getting started

Use the Node.js version from `.nvmrc`, then:

```bash
npm install
cp .env.example .env        # fill in the values
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed         # sample categories and dishes
npm run dev                 # http://localhost:3000
```

### Admin accounts

There are no built-in default credentials.

- **Super admin** — set `SUPER_ADMIN_LOGIN` and `SUPER_ADMIN_PASSWORD` in `.env`. If `SUPER_ADMIN_PASSWORD` is unset, super-admin sign-in is disabled entirely.
- **Venue admin** — created per restaurant from the super-admin panel. The password is stored as a bcrypt hash inside that restaurant's `settings` JSON.

### Security keys

Set these in `.env` (and as Worker secrets in production) to long random values:

- `ADMIN_SESSION_SECRET` — signs the admin session cookie. Falls back to `QR_TOKEN_SECRET` if unset. In production, if neither is set, sessions cannot be issued or verified and sign-in fails closed.
- `QR_TOKEN_SECRET` — signs table QR session tokens.
- `QR_TABLE_KEY_SECRET` — signs the per-table access keys embedded in QR links.

```bash
npx wrangler secret put ADMIN_SESSION_SECRET
```

Rotating `ADMIN_SESSION_SECRET` invalidates every active admin session.

### Image uploads (R2)

Workers have no writable filesystem, so dish photos go to an R2 bucket bound as `MEDIA_BUCKET` and are served back through `/api/media/<key>`. Keys are prefixed per restaurant (`r<id>/<uuid>.<ext>`).

One-time setup — **`wrangler deploy` fails until this is done**, because `wrangler.jsonc` references the bucket:

1. Enable R2 in the Cloudflare dashboard (one-time, requires accepting R2 terms).
2. Create the bucket:

```bash
npx wrangler r2 bucket create qr-menu-media
```

Notes:

- Images uploaded before R2 still live in `public/uploads` and keep their `/uploads/...` URLs. They ship as static assets and are not migrated.
- Under plain `next dev` there is no binding, so uploads fall back to writing into `public/uploads`.
- Deleting a dish does not delete its image from R2 yet; orphans accumulate.

Do not run `npm run cf-typegen`. The generated `cloudflare-env.d.ts` also brings in the Workers runtime `Request` type, whose `json()` returns `unknown` instead of `any`, which breaks every route that reads a request body. Bindings are typed by hand in `src/types/cloudflare.d.ts` instead.

### Deploy

```bash
npm run deploy              # OpenNext build + wrangler deploy
```

## Author

Built and run by **Alimran Asgarov** · [GitHub](https://github.com/Alimressi) · Telegram [@imrasg](https://t.me/imrasg)
