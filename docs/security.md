# Security

## Authentication

- **Method:** Custom JWT tokens with bcrypt password hashing (12 rounds, 72-byte max UTF-8 check)
- **Token format:** Bearer token in Authorization header (forwarded server-side by Next.js BFF from an `HttpOnly`, `SameSite=Lax` cookie)
- **Token expiry:** Configurable (`JWT_EXPIRES_IN`, default `1h`)
- **Password hashing:** bcrypt (`^6.0.0`) with work factor 12

## Authorization

### Role-Based Access Control

Two roles: `USER` and `ADMIN`

- **USER** — created via public registration
- **ADMIN** — provisioned via secure administrative command only
- Public registration cannot assign ADMIN role

### Resource Access Rules

- Users can only access their own tickets
- Users can edit (title, description, category) only while ticket is OPEN
- Users can delete only their own OPEN tickets
- Only admins can modify ticket status or priority
- Users can comment on their own non-deleted, non-closed tickets
- Admins can respond to any non-deleted, non-closed ticket

### Status Transition Rules

| From | Allowed To |
|------|-----------|
| OPEN | IN_PROGRESS, RESOLVED |
| IN_PROGRESS | OPEN, RESOLVED |
| RESOLVED | IN_PROGRESS, CLOSED |
| CLOSED | (none — terminal state) |

## Data Protection

- Password hashes are **never** returned in API responses
- JWT secrets stored in environment variables only
- Soft-deleted tickets excluded from normal queries
- Database credentials never committed to source control

## BFF & Transport Security

- **Helmet** — sets security HTTP headers
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options`
  - Strict-Transport-Security
  - Content-Security-Policy
- **CORS** — restricted to configured frontend origin
- **CSRF / Origin validation** — shared complete-origin validation (`scheme + host + port`, plus `Sec-Fetch-Site` check) enforced on `/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, and `/api/proxy/*` mutations
- **No-store caching** — `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, and `Expires: 0` on all `/api/auth/*` and `/api/proxy/*` responses
- **Strict BFF proxy allowlist** — only explicit ticket/comment/activity/dashboard paths and methods are forwarded; auth routes are excluded
- **Database concurrency** — ticket mutations and comment creation acquire PostgreSQL `SELECT ... FOR UPDATE` locks on `helpdesk.tickets` inside `Serializable` transactions with bounded retries for Prisma `P2034` / PostgreSQL `40001` conflicts
- **JSON body limit** — 1MB maximum request size
- **HTTPS** — enforced in production via Vercel

## Environment Variables

| Variable | Purpose | Sensitive |
|----------|---------|-----------|
| DATABASE_URL | PostgreSQL connection | ✅ |
| DIRECT_URL | Direct DB connection (migrations) | ✅ |
| JWT_SECRET | Token signing key | ✅ |
| JWT_EXPIRES_IN | Token TTL | ❌ |
| FRONTEND_URL | CORS allowed origin | ❌ |
| NEXT_PUBLIC_API_URL | Frontend API base URL | ❌ |

### Rules

- All sensitive variables are server-side only
- No `NEXT_PUBLIC_` prefix on secrets
- `.env` files are gitignored
- `.env.example` templates contain only placeholder values
- Backend validates all required environment variables at startup

## Request Logging

- Morgan middleware logs HTTP requests
- Sensitive fields are automatically redacted:
  - `password` → `[REDACTED]`
  - `token` → `[REDACTED]`
  - `authorization` → `[REDACTED]`
  - Bearer tokens → `Bearer [REDACTED]`

## Input Validation

- All user input validated with Zod schemas before processing
- Validation errors return structured `422` responses with field-level details
- Shared validation constants prevent inconsistency between client and server

## Known Limitations

- In-memory rate limiting resets across serverless cold starts (Redis recommended for distributed enforcement)
- No refresh tokens (users re-authenticate after 1h expiry)
- No token revocation store prior to JWT expiration
- No audit logging beyond ticket activity events
