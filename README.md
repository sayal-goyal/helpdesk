# Helpdesk — Support Ticket System

A production-quality Mini Helpdesk System built as a full-stack monorepo for a Full Stack Developer technical assessment.

## Live Deployment

| Surface | URL |
|---------|-----|
| Frontend (Next.js App Router) | https://sayal-helpdesk.vercel.app |
| Backend API (Express 5) | https://sayal-helpdesk-api.vercel.app |
| Health Check | https://sayal-helpdesk-api.vercel.app/api/health |
| Swagger UI | https://sayal-helpdesk-api.vercel.app/api/docs/ |
| OpenAPI 3.0.3 JSON | https://sayal-helpdesk-api.vercel.app/api/docs.json |

---

## Architecture

```
Browser → Next.js BFF (Vercel) → Express API (Vercel) → PostgreSQL (Supabase)
```

```
helpdesk/
  apps/
    frontend/        # Next.js 15 App Router (TypeScript, Tailwind CSS v4)
    backend/         # Express 5 + Prisma 6 + Zod v4 (TypeScript strict)
  packages/
    contracts/       # Shared Zod schemas, TypeScript types, enums
  e2e/               # Playwright end-to-end test suite
  docs/              # Architecture, API, database, security, and QA documentation
```

### Key design decisions

| Concern | Decision |
|---------|----------|
| Auth | Custom JWT (HS256), 1h expiry, stored in `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production) |
| BFF | Next.js route handlers proxy allowlisted API routes to Express; JWT never reaches browser JS |
| DB locking | `SELECT FOR UPDATE` (`helpdesk.tickets`) + serializable transactions with bounded P2034/40001 retry |
| Validation | Shared strict Zod v4 schemas across frontend and backend |
| Events | Synchronous event dispatcher persists activity logs inside transactions |
| Soft-delete | `deletedAt` timestamp on tickets; excluded from all queries and statistics |

---

## Roles and Permissions

| Action | USER | ADMIN |
|--------|------|-------|
| Register / Login | ✅ | ✅ |
| Create ticket | ✅ | ❌ |
| View own tickets | ✅ | — |
| View all tickets | — | ✅ |
| Edit own OPEN ticket | ✅ | ❌ |
| Delete own OPEN ticket | ✅ | ❌ |
| Update status | ❌ | ✅ |
| Update priority | ❌ | ✅ |
| Comment on own non-closed ticket | ✅ | — |
| Comment on any non-closed ticket | — | ✅ |
| Dashboard (own) | ✅ | — |
| Dashboard (system) | — | ✅ |

---

## Reviewer Access Instructions

1. **User Flow:** Visit [https://sayal-helpdesk.vercel.app/register](https://sayal-helpdesk.vercel.app/register) to create a `USER` account and sign in at `/login`. Public registration always assigns the `USER` role.
2. **Admin Flow:** Admin accounts cannot be created via public registration; they are provisioned exclusively via `bun run admin:create`. Reviewer administrator credentials should be shared out-of-band and are never committed to Git.
3. **Interactive API Docs:** Open [https://sayal-helpdesk-api.vercel.app/api/docs/](https://sayal-helpdesk-api.vercel.app/api/docs/), call `POST /api/auth/login` (or use **Authorize** with a valid Bearer JWT), and test endpoints directly.

---

## QA Evidence Screenshots

Captured during verified QA runs (sanitized test accounts only; stored under `docs/qa/screenshots/`):

| Flow | Screenshot |
|------|------------|
| Login | ![Login](docs/qa/screenshots/login.png) |
| User Dashboard | ![User Dashboard](docs/qa/screenshots/user-dashboard.png) |
| Tickets Search, Filter & Sort | ![Tickets Filters](docs/qa/screenshots/user-tickets-filters.png) |
| Ticket Detail & Activity Timeline | ![Ticket Detail](docs/qa/screenshots/ticket-detail-activity.png) |
| Admin All Tickets View | ![Admin Tickets](docs/qa/screenshots/admin-tickets.png) |
| Mobile Responsive (`390px`) | ![Mobile Tickets](docs/qa/screenshots/mobile-tickets.png) |
| Swagger UI (`/api/docs/`) | ![Swagger UI](docs/qa/screenshots/swagger-ui.png) |

---

## Local Setup

### Prerequisites
- Bun ≥ 1.1
- Node.js 24.x LTS
- PostgreSQL (Supabase or local)

### 1. Install dependencies

```bash
bun install
```

### 2. Configure environment

```bash
# Backend
cp apps/backend/.env.example apps/backend/.env
# Edit apps/backend/.env — set DATABASE_URL, DIRECT_URL, JWT_SECRET

# Frontend
cp apps/frontend/.env.example apps/frontend/.env.local
# Default API_BASE_URL=http://localhost:4000 is pre-configured for local dev
```

### 3. Run migrations

```bash
cd apps/backend
bunx prisma migrate deploy
# or for development
bunx prisma migrate dev
```

### 4. Create admin account

```bash
cd apps/backend
bun run admin:create
```

### 5. Start development servers

```bash
# From repository root — builds @helpdesk/contracts, then runs contracts watch,
# backend (port 4000), and frontend (port 3000) concurrently
bun run dev
```

Or run them individually:

```bash
# Terminal 1 — Contracts watch
cd packages/contracts && bun run dev

# Terminal 2 — Backend (port 4000)
cd apps/backend && bun dev

# Terminal 3 — Frontend (port 3000)
cd apps/frontend && bun dev
```

---

## Testing

```bash
# Full static + unit + build verification (lint, typecheck, unit tests, build)
bun run verify

# Unit and regression tests only (backend Vitest + frontend security & error-utils tests)
bun run test

# Real PostgreSQL integration tests (requires local/disposable DATABASE_URL; do not run against shared prod DB)
bun run --filter '@helpdesk/backend' test:integration

# Playwright E2E regression suite (set E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD for full admin coverage)
PLAYWRIGHT_BASE_URL=http://localhost:3000 PLAYWRIGHT_API_URL=http://localhost:4000 bun run test:e2e

# Regenerate static OpenAPI specification after changing @openapi JSDoc annotations
bun run --filter '@helpdesk/backend' docs:generate
```

---

## API Documentation

Swagger UI is available locally at `http://localhost:4000/api/docs/` and in production at [https://sayal-helpdesk-api.vercel.app/api/docs/](https://sayal-helpdesk-api.vercel.app/api/docs/), backed by the static OpenAPI JSON at `/api/docs.json`.

### Endpoints summary

| Method | Path | Auth | Role |
|--------|------|------|------|
| GET | /api/health | — | — |
| POST | /api/auth/register | — | — |
| POST | /api/auth/login | — | — |
| GET | /api/auth/me | Bearer | any |
| GET | /api/tickets | Bearer | any |
| POST | /api/tickets | Bearer | USER |
| GET | /api/tickets/:id | Bearer | any |
| PATCH | /api/tickets/:id | Bearer | USER (owner, OPEN only) |
| DELETE | /api/tickets/:id | Bearer | USER (owner, OPEN only) |
| PATCH | /api/tickets/:id/status | Bearer | ADMIN |
| PATCH | /api/tickets/:id/priority | Bearer | ADMIN |
| GET | /api/tickets/:id/comments | Bearer | any |
| POST | /api/tickets/:id/comments | Bearer | any (non-CLOSED) |
| GET | /api/tickets/:id/activity | Bearer | any |
| GET | /api/dashboard/stats | Bearer | any |

---

## Database Schema

```
User ──< Ticket ──< Comment
            │
            └──< ActivityLog
```

| Table | Key columns |
|-------|-------------|
| `helpdesk.users` | id (UUID), name, email (unique), password_hash, role (USER\|ADMIN) |
| `helpdesk.tickets` | id (UUID), title, description, category, priority, status, user_id (FK), resolved_at, deleted_at |
| `helpdesk.comments` | id (UUID), ticket_id (FK), user_id (FK), message |
| `helpdesk.activity_logs` | id (UUID), ticket_id (FK), actor_id (FK), event_type, metadata (JSONB) |

### Status transitions

```
OPEN → IN_PROGRESS, RESOLVED
IN_PROGRESS → OPEN, RESOLVED
RESOLVED → IN_PROGRESS, CLOSED
CLOSED → (terminal)
```

### Activity events

| Event | Trigger |
|-------|---------|
| `TICKET_CREATED` | Ticket created |
| `TICKET_UPDATED` | Title/description/category changed |
| `STATUS_CHANGED` | Status transition |
| `TICKET_RESOLVED` | Status → RESOLVED (in addition to `STATUS_CHANGED`) |
| `PRIORITY_CHANGED` | Priority updated |
| `COMMENT_ADDED` | Comment posted |
| `TICKET_DELETED` | Soft delete |

---

## Deployment to Vercel

### Two separate Vercel projects from the monorepo

#### `sayal-helpdesk` (Frontend)

| Setting | Value |
|---------|-------|
| Framework | Next.js |
| Root directory | `apps/frontend` |
| Node.js version | `24.x` (set via `engines.node` in `package.json`) |
| Build command | `cd ../.. && bun run --filter '@helpdesk/contracts' build && cd apps/frontend && bun run build` |
| Install command | `cd ../.. && bun install --frozen-lockfile` |

**Environment variables (Vercel project settings):**
```
API_BASE_URL=https://sayal-helpdesk-api.vercel.app
NODE_ENV=production
```

#### `sayal-helpdesk-api` (Backend)

| Setting | Value |
|---------|-------|
| Framework | Express (`src/index.ts`) |
| Root directory | `apps/backend` |
| Node.js version | `24.x` (set via `engines.node` in `package.json`) |
| Build command | `cd ../.. && bun run --filter '@helpdesk/contracts' build && cd apps/backend && bun run prisma:generate && bun run build` |
| Install command | `cd ../.. && bun install --frozen-lockfile` |

**Environment variables (Vercel project settings):**
```
DATABASE_URL=postgresql://...pooler...?pgbouncer=true&connection_limit=1
DIRECT_URL=postgresql://...direct...
JWT_SECRET=<min 32 chars>
JWT_EXPIRES_IN=1h
FRONTEND_URL=https://sayal-helpdesk.vercel.app
NODE_ENV=production
```

### Database migrations (run once before deployment)

```bash
# From apps/backend, using DIRECT_URL (not pooler)
DATABASE_URL=$DIRECT_URL bunx prisma migrate deploy
```

### Prisma and bcrypt on Vercel

- `apps/backend/prisma/schema.prisma` sets `binaryTargets = ["native", "rhel-openssl-3.0.x"]` so Prisma generates the Linux OpenSSL 3.0 query engine required by Vercel Functions.
- `apps/backend/package.json` defines `"postinstall": "prisma generate"` and `apps/backend/vercel.json` runs `prisma:generate` during build.
- `apps/backend/vercel.json` uses the official Express `src/index.ts` entry point (`"framework": "express"`) without `dist/server.js` rewrites, and `package.json` pins `"engines": { "node": "24.x" }`.
- `bcrypt` v6 ships N-API `linux-x64` prebuilds compatible with Node.js `24.x`.

---

## Known Limitations

| Limitation | Notes |
|------------|-------|
| No refresh tokens | Access tokens expire in 1h; user must re-login |
| In-memory rate limiting | Resets on serverless cold start; use Redis in production for distributed enforcement |
| Serializable transactions | May surface retryable `P2034` / `40001` conflicts under high concurrency (retried up to 3 times) |
| Vercel function cold starts | First request after idle may incur cold-start latency |
| bcrypt native bindings | Requires Node.js runtime (`24.x` LTS via `engines.node`, not Edge) |
| No real-time updates | Ticket status/comment changes require page refresh |
| Swagger CDN assets on Vercel | `/api/docs/` uses pinned `cdn.jsdelivr.net` Swagger UI assets on Vercel (`VERCEL=1`) and local assets offline |

---

## Security Trade-offs

- **JWT in HttpOnly cookie**: prevents XSS token theft; CSRF is mitigated by shared complete-origin validation (scheme + host + port) on `/api/auth/{login,register,logout}` and `/api/proxy/*` mutations, plus `Cache-Control: no-store` on all auth and proxy responses.
- **No token revocation**: JWT is valid until expiry (`1h`); logout clears the client `hd_token` cookie.
- **bcrypt work factor 12**: strong password hashing; adds ~250–400ms per login/register call.
- **Password max 72 UTF-8 bytes**: enforced at schema level to match bcrypt's internal 72-byte truncation limit.
