# EngZz API

Backend API for **EngZz**, a multi-stop grocery and local delivery platform for Nabroh & surrounding villages.

## Tech Stack

- **Runtime & Language:** Node.js (see `.nvmrc`: `26.15.1`), TypeScript (`noEmit` + native Node TypeScript execution)
- **Framework:** Express 5, Socket.IO
- **Database & ORM:** PostgreSQL (`pg`), Drizzle ORM & `drizzle-kit`
- **Validation & Docs:** Zod, `@asteasolutions/zod-to-openapi`, `swagger-ui-express`
- **Auth & Security:** `jose` (JWT access/refresh tokens), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`
- **Media, Push & Logging:** `multer`, `sharp` (WebP compression), `firebase-admin` (FCM), `pino` / `pino-http`

## Prerequisites

- **Node.js:** `26.15.1` (matches `.nvmrc`)
- **pnpm:** `12.30.1` (matches `packageManager` in `package.json`)
- **PostgreSQL:** running instance accessible via `DATABASE_URL`

## Getting Started

1. **Install dependencies:**

   ```bash
   pnpm install
   ```

2. **Configure environment variables:**

   ```bash
   cp .env.example .env
   ```

   Update `.env` with your PostgreSQL connection string and JWT secrets (at least 32 characters each).

3. **Run database migrations:**

   ```bash
   pnpm db:migrate
   ```

4. **Seed initial data (optional):**

   ```bash
   pnpm db:seed
   ```

   Seeds initial platform settings, Nabroh & village delivery zones, starter categories, starter master catalog items, and initial admin/shipping company accounts.

5. **Start the development server:**

   ```bash
   pnpm dev
   ```

   The server listens on `PORT` (default `4000`).

## Available Scripts

| Script             | Command                                      | Description                                                   |
| ------------------ | -------------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`         | `node --watch --env-file=.env src/server.ts` | Start server in watch mode                                    |
| `pnpm start`       | `node --env-file=.env src/server.ts`         | Start server                                                  |
| `pnpm typecheck`   | `tsc --noEmit`                               | Run TypeScript type checking                                  |
| `pnpm db:generate` | `drizzle-kit generate`                       | Generate Drizzle SQL migrations from `src/db/schema/index.ts` |
| `pnpm db:migrate`  | `drizzle-kit migrate`                        | Apply migrations from `./drizzle`                             |
| `pnpm db:seed`     | `node --env-file=.env src/db/seed.ts`        | Seed starter database records                                 |

## Environment Variables

Defined and validated in `src/config/env.ts` (see `.env.example`):

| Variable                   | Required | Default                           | Description                                                                 |
| -------------------------- | -------- | --------------------------------- | --------------------------------------------------------------------------- |
| `PORT`                     | No       | `4000`                            | HTTP server port                                                            |
| `NODE_ENV`                 | No       | `development`                     | `development` or `production`                                               |
| `DATABASE_URL`             | Yes      | —                                 | PostgreSQL connection string                                                |
| `JWT_ACCESS_SECRET`        | Yes      | —                                 | Access token signing secret (min 32 chars)                                  |
| `JWT_REFRESH_SECRET`       | Yes      | —                                 | Refresh token signing secret (min 32 chars)                                 |
| `UPLOAD_DIR`               | No       | `/tmp/engzz-uploads`              | Local directory for compressed WebP uploads                                 |
| `OPENFOODFACTS_USER_AGENT` | No       | `EngZz-API/1.0 (info@engzz.site)` | User-Agent header for Open Food Facts lookups                               |
| `GEOCODING_PROVIDER`       | No       | `auto`                            | Reverse geocoding provider (`auto`, `google`, or `nominatim`)               |
| `GOOGLE_MAPS_API_KEY`      | No       | `""`                              | Server-side Google Maps API key restricted to Geocoding API                 |
| `FIREBASE_PROJECT_ID`      | No       | `""`                              | Firebase Admin project ID (FCM)                                             |
| `FIREBASE_CLIENT_EMAIL`    | No       | `""`                              | Firebase Admin service account email                                        |
| `FIREBASE_PRIVATE_KEY`     | No       | `""`                              | Firebase Admin private key                                                  |
| `EMAIL_PROVIDER`           | No       | `resend`                          | Active email provider (`resend` HTTPS API or `smtp`)                        |
| `RESEND_API_KEY`           | No       | `""`                              | Resend API key (required when `EMAIL_PROVIDER=resend`)                      |
| `OTP_FROM_EMAIL`           | No       | `""`                              | Sender address for OTP emails (e.g. `"EngZz <otp@engzz.site>"`)             |
| `SUPPORT_EMAIL`            | No       | `""`                              | Support email used as `info` sender, `replyTo`, and `app-settings` fallback |
| `SMTP_HOST`                | No       | `""`                              | SMTP server host (e.g. `smtp.resend.com`)                                   |
| `SMTP_PORT`                | No       | `465`                             | SMTP server port                                                            |
| `SMTP_SECURE`              | No       | Auto (`true` for port `465`)      | Optional explicit TLS flag (`true` or `false`)                              |
| `SMTP_USER`                | No       | `""`                              | SMTP auth username (e.g. `resend`)                                          |
| `SMTP_PASSWORD`            | No       | `""`                              | SMTP auth password / API key                                                |
| `CORS_ORIGIN`              | No       | `*`                               | `*` or comma-separated allowed origins                                      |

## API Endpoints & Docs

- **Health Check:** `GET /health`
- **Public App Settings (all apps/roles):** `GET /api/v1/app-settings` (returns `brandName: "EngZz"`, `brandNameAr: "إنجز"`, support info, terms URL, min order, and optional ETA via `lat`/`lng`)
- **Swagger / OpenAPI Docs:** `GET /docs`
- **OpenAPI 3.0.3 JSON:**
  - Full spec: `GET /docs/openapi.json`
  - Per-app filtered specs: `GET /docs/openapi/{customer,store,shipping-company,driver,admin}.json`
- **Dynamic Postman Collections:** `GET /docs/postman/{customer,store,shipping-company,driver,admin}` (append `?download=1` to download)
- **Uploaded Media:** `/uploads` (served from `UPLOAD_DIR`)

### TypeScript Client Codegen (Next.js & React Native)

Generate full end-to-end types and React Query hooks directly from your app's filtered OpenAPI spec with zero manual response types:

```bash
# In your Next.js dashboard or React Native app:
pnpm add openapi-fetch openapi-react-query
pnpm add -D openapi-typescript

# Generate types (replace "customer" with store / shipping-company / driver / admin):
npx openapi-typescript http://localhost:4000/docs/openapi/customer.json -o src/types/api.generated.d.ts
```

```ts
import createFetchClient from "openapi-fetch";
import createClient from "openapi-react-query";
import type { paths } from "./types/api.generated";

const fetchClient = createFetchClient<paths>({
  baseUrl: process.env.NEXT_PUBLIC_API_URL,
});
export const $api = createClient(fetchClient);

// Fully typed query + response autocomplete:
const { data } = $api.useQuery("get", "/api/v1/app-settings");
```

- **API v1 Route Groups:**
  - `/api/v1/auth` — Customer OTP auth, staff login, token refresh/logout, FCM device tokens
  - `/api/v1/customer` — Delivery areas, customer addresses, categories, stores, and product search
  - `/api/v1/cart` — Multi-stop cart management (up to 4 stores)
  - `/api/v1/orders` — COD checkout, order history/tracking, cancellation, reorder, ratings, and issues
  - `/api/v1/store` — Store profile, working hours, staff, sub-categories, barcode/master catalog lookup, products/variants, and stop fulfillment
  - `/api/v1/driver` — Availability, GPS location updates, available/active orders, arrival geofencing, delivery & COD failure handling
  - `/api/v1/admin` — Platform settings, categories, delivery zones/areas, master catalog, stores, drivers, shipping companies, commission claims, issues, and customer moderation

### Realtime (Socket.IO)

Initialized alongside the HTTP server in `src/server.ts` (`src/realtime/socket.ts`). Clients authenticate with a JWT token and join role-appropriate rooms (`user:<id>`, `drivers:available`, `admin:alerts`, `store:<storeId>`), plus `order:subscribe` for `order:<parentOrderId>` updates.

### Background Jobs

`src/server.ts` starts the SLA escalation poller (`src/jobs/sla-escalation.job.ts`) on a 15-second interval.

## Project Structure

```text
├── drizzle/               # Generated Drizzle SQL migrations & meta snapshots
├── src/
│   ├── app.ts             # Express app setup, middleware, docs & route mounting
│   ├── server.ts          # HTTP server, Socket.IO, SLA poller & graceful shutdown
│   ├── config/            # Environment validation & domain constants
│   ├── db/                # Drizzle pool/client, schema modules & seed script
│   ├── docs/              # OpenAPI 3.0.3 spec builder
│   ├── jobs/              # Background SLA escalation poller
│   ├── middlewares/       # Auth, validation, rate limiting, upload & error handling
│   ├── modules/           # Route handlers & Zod schemas (auth, customer, cart, orders, store, driver, admin)
│   ├── realtime/          # Socket.IO authentication & room management
│   ├── services/          # Business logic (pricing, checkout, lifecycle, tokens, FCM, Open Food Facts, images)
│   └── utils/             # Error helpers, order code & validation utilities
├── drizzle.config.ts
├── package.json
└── tsconfig.json
```
