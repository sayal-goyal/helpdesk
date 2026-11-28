# Helpdesk — Support Ticket System

A production-quality Mini Helpdesk System built as a full-stack monorepo for a Full Stack Developer technical assessment.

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
  docs/              # Architecture and API documentation
```

### Key design decisions

| Concern | Decision |
|---------|----------|
| Auth | Custom JWT (HS256), 1h expiry, stored in HttpOnly cookie |
| BFF | Next.js route handlers proxy to Express; JWT never reaches browser JS |
| DB locking | `SELECT FOR UPDATE` + serializable transactions with retry |
| Validation | Shared Zod v4 schemas across frontend and backend |
| Events | Synchronous event dispatcher persists activity logs inside transactions |
| Soft-delete | `deletedAt` timestamp on tickets; excluded from all queries |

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
| Comment on own ticket | ✅ | — |
| Comment on any ticket | — | ✅ |
| Dashboard (own) | ✅ | — |
| Dashboard (system) | — | ✅ |

---

## Local Setup

### Prerequisites
- Bun ≥ 1.1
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
# Edit apps/frontend/.env.local — set API_BASE_URL=http://localhost:4000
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
# Terminal 1 — Backend (port 4000)
cd apps/backend && bun dev

# Terminal 2 — Frontend (port 3000)
cd apps/frontend && bun dev
```

---

## Testing

```bash
# Unit and integration tests (mocked DB)
bun run --filter '@helpdesk/backend' test

# Type checking
bun run typecheck

# Linting
bun run lint

# Full build
bun run build
```

---

## API Documentation

Swagger UI is available at `http://localhost:4000/api/docs` when the backend is running.

### Endpoints summary

| Method | Path | Auth | Role |
|--------|------|------|------|
| POST | /api/auth/register | — | — |
| POST | /api/auth/login | — | — |
| GET | /api/auth/me | Bearer | any |
| GET | /api/tickets | Bearer | any |
| POST | /api/tickets | Bearer | USER |
| GET | /api/tickets/:id | Bearer | any |
| PATCH | /api/tickets/:id | Bearer | USER |
| DELETE | /api/tickets/:id | Bearer | USER |
| PATCH | /api/tickets/:id/status | Bearer | ADMIN |
| PATCH | /api/tickets/:id/priority | Bearer | ADMIN |
| GET | /api/tickets/:id/comments | Bearer | any |
| POST | /api/tickets/:id/comments | Bearer | any |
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
| User | id (UUID), name, email (unique), passwordHash, role (USER\|ADMIN) |
| Ticket | id (UUID), title, description, category, priority, status, userId (FK), deletedAt |
| Comment | id (UUID), ticketId (FK), userId (FK), message |
| ActivityLog | id (UUID), ticketId (FK), actorId (FK), eventType, metadata (JSON) |

All tables live in the `helpdesk` PostgreSQL schema.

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
| TICKET_CREATED | Ticket created |
| TICKET_UPDATED | Title/description/category changed |
| STATUS_CHANGED | Status transition |
| TICKET_RESOLVED | Status → RESOLVED (in addition to STATUS_CHANGED) |
| PRIORITY_CHANGED | Priority updated |
| COMMENT_ADDED | Comment posted |
| TICKET_DELETED | Soft delete |

---

## Deployment to Vercel

### Two separate Vercel projects from the monorepo

#### helpdesk-frontend

| Setting | Value |
|---------|-------|
| Framework | Next.js |
| Root directory | `apps/frontend` |
| Build command | `cd ../.. && bun run --filter '@helpdesk/contracts' build && cd apps/frontend && bun run build` |
| Install command | `cd ../.. && bun install --frozen-lockfile` |

**Environment variables (Vercel project settings):**
```
API_BASE_URL=https://helpdesk-backend.vercel.app
NODE_ENV=production
```

#### helpdesk-backend

| Setting | Value |
|---------|-------|
| Framework | Other |
| Root directory | `apps/backend` |
| Build command | `cd ../.. && bun run --filter '@helpdesk/contracts' build && cd apps/backend && bun run build` |
| Install command | `cd ../.. && bun install --frozen-lockfile` |
| Output directory | `dist` |

**Environment variables (Vercel project settings):**
```
DATABASE_URL=postgresql://...pooler...?pgbouncer=true&connection_limit=1
DIRECT_URL=postgresql://...direct...
JWT_SECRET=<min 32 chars>
JWT_EXPIRES_IN=1h
FRONTEND_URL=https://helpdesk-frontend.vercel.app
NODE_ENV=production
```

### Database migrations (run once before deployment)

```bash
# From apps/backend, using DIRECT_URL (not pooler)
DATABASE_URL=$DIRECT_URL bunx prisma migrate deploy
```

### Prisma on Vercel

Add to `apps/backend/package.json` scripts:
```json
"postinstall": "prisma generate"
```

This ensures the Prisma client is generated during Vercel's build step.

---

## Known Limitations

| Limitation | Notes |
|------------|-------|
| No refresh tokens | Access tokens expire in 1h; user must re-login |
| In-memory rate limiting | Resets on function restart; use Redis in production |
| Serializable transactions | May surface retryable errors under very high concurrency |
| Vercel function cold starts | First request after idle may be slow |
| bcrypt native bindings | Requires `nodejs20.x` runtime on Vercel (not Edge) |
| No real-time updates | Ticket status changes require page refresh |

---

## Security Trade-offs

- **JWT in HttpOnly cookie**: prevents XSS token theft; vulnerable to CSRF (mitigated by origin check in BFF proxy)
- **No token revocation**: JWT is valid until expiry; logout only clears the client cookie
- **bcrypt work factor 12**: good balance of security vs. latency for a monolith; adjust for serverless cold-start budget
- **Password max 72 bytes**: enforced at schema level to match bcrypt's internal limit
