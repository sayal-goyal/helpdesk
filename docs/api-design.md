# API Design

## Base URL

```
/api
```

## Authentication

JWT Bearer tokens in the `Authorization` header:

```
Authorization: Bearer <token>
```

## Standard Response Format

### Success

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "pageSize": 10,
    "totalCount": 42,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

### Error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": {
      "body.email": ["Invalid email format"]
    }
  }
}
```

## Endpoints

### System

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | No | Health check |

### Authentication (P02)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | No | Register new user |
| POST | `/api/auth/login` | No | Login and get JWT |
| GET | `/api/auth/me` | Yes | Get current user profile |

### Tickets (P03)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/tickets` | User | Create ticket |
| GET | `/api/tickets` | Yes | List tickets (own for user, all for admin) |
| GET | `/api/tickets/:id` | Yes | Get ticket detail |
| PATCH | `/api/tickets/:id` | User | Update own OPEN ticket |
| DELETE | `/api/tickets/:id` | User | Soft-delete own OPEN ticket |

**Query Parameters (GET /api/tickets):**
- `page` — Page number (default: 1)
- `pageSize` — Items per page (default: 10, max: 100)
- `status` — Filter by status
- `priority` — Filter by priority
- `category` — Filter by category
- `search` — Full-text search
- `sortBy` — Sort field (default: createdAt)
- `sortOrder` — asc or desc (default: desc)

### Comments (P03)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/tickets/:id/comments` | Yes | Add comment |
| GET | `/api/tickets/:id/comments` | Yes | List comments |

### Activity (P03)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/tickets/:id/activity` | Yes | Get ticket activity log |

### Dashboard (P04)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/dashboard/stats` | Yes | Dashboard statistics (own for user, all for admin) |

## Role Permission Matrix

| Action | USER | ADMIN |
|--------|------|-------|
| Register | ✅ | — |
| Login | ✅ | ✅ |
| Create ticket | ✅ | — |
| View own tickets | ✅ | — |
| View all tickets | — | ✅ |
| Edit own OPEN ticket | ✅ | — |
| Delete own OPEN ticket | ✅ | — |
| Change ticket status | — | ✅ |
| Change ticket priority | — | ✅ |
| Comment on own ticket | ✅ | — |
| Comment on any ticket | — | ✅ |
| View dashboard stats | ✅ | ✅ |

## Ticket Lifecycle

```mermaid
stateDiagram-v2
    [*] --> OPEN: User creates ticket
    OPEN --> IN_PROGRESS: Admin starts work
    OPEN --> RESOLVED: Admin resolves
    IN_PROGRESS --> OPEN: Admin reopens
    IN_PROGRESS --> RESOLVED: Admin resolves
    RESOLVED --> IN_PROGRESS: Admin reopens
    RESOLVED --> CLOSED: Admin closes
    CLOSED --> [*]: Terminal state
```

## Error Codes

| Code | HTTP Status | Description |
|------|------------|-------------|
| BAD_REQUEST | 400 | Invalid request format |
| UNAUTHORIZED | 401 | Missing or invalid auth |
| FORBIDDEN | 403 | Insufficient permissions |
| NOT_FOUND | 404 | Resource not found |
| CONFLICT | 409 | Duplicate resource |
| VALIDATION_ERROR | 422 | Schema validation failed |
| INTERNAL_ERROR | 500 | Unexpected server error |

## Constraints

- Password hashes never appear in API responses
- Soft-deleted tickets excluded from normal queries
- Users can only edit title, description, category while OPEN
- Commenting blocked on CLOSED and deleted tickets
- Admin accounts cannot be created via registration
