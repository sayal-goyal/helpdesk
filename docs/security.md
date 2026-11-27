# Security

## Authentication

- **Method:** Custom JWT tokens with bcrypt password hashing
- **Token format:** Bearer token in Authorization header
- **Token expiry:** Configurable (default: 7 days)
- **Password hashing:** bcrypt with default salt rounds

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

## Transport Security

- **Helmet** — sets security HTTP headers
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options`
  - Strict-Transport-Security
  - Content-Security-Policy
- **CORS** — restricted to configured frontend origin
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

## Known Limitations (P01)

- No rate limiting yet (planned for production hardening)
- No CSRF protection (stateless JWT, not cookie-based)
- No request ID tracking yet
- No audit logging beyond activity events
