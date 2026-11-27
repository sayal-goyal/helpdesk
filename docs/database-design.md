# Database Design

## Overview

PostgreSQL hosted on Supabase, accessed via Prisma ORM. All tables live in a private `helpdesk` schema to isolate from Supabase's public API.

## Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ tickets : creates
    users ||--o{ comments : writes
    users ||--o{ activity_logs : performs
    tickets ||--o{ comments : has
    tickets ||--o{ activity_logs : tracks

    users {
        uuid id PK
        varchar name
        varchar email UK
        varchar password_hash
        enum role
        timestamptz created_at
        timestamptz updated_at
    }

    tickets {
        uuid id PK
        uuid user_id FK
        varchar title
        text description
        enum category
        enum priority
        enum status
        timestamptz created_at
        timestamptz updated_at
        timestamptz resolved_at
        timestamptz deleted_at
    }

    comments {
        uuid id PK
        uuid ticket_id FK
        uuid user_id FK
        text message
        timestamptz created_at
        timestamptz updated_at
    }

    activity_logs {
        uuid id PK
        uuid ticket_id FK
        uuid actor_id FK
        enum event_type
        jsonb metadata
        timestamptz created_at
    }
```

## Models

### User

| Column | Type | Constraints |
|--------|------|------------|
| id | UUID | PK, default `gen_random_uuid()` |
| name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(255) | NOT NULL, UNIQUE |
| password_hash | VARCHAR(255) | NOT NULL |
| role | UserRole | NOT NULL, default `USER` |
| created_at | TIMESTAMPTZ | NOT NULL, default `now()` |
| updated_at | TIMESTAMPTZ | NOT NULL, auto-update |

### Ticket

| Column | Type | Constraints |
|--------|------|------------|
| id | UUID | PK, default `gen_random_uuid()` |
| user_id | UUID | FK → users.id, CASCADE |
| title | VARCHAR(200) | NOT NULL |
| description | TEXT | NOT NULL |
| category | TicketCategory | NOT NULL |
| priority | TicketPriority | NOT NULL, default `MEDIUM` |
| status | TicketStatus | NOT NULL, default `OPEN` |
| created_at | TIMESTAMPTZ | NOT NULL, default `now()` |
| updated_at | TIMESTAMPTZ | NOT NULL, auto-update |
| resolved_at | TIMESTAMPTZ | nullable |
| deleted_at | TIMESTAMPTZ | nullable (soft delete) |

### Comment

| Column | Type | Constraints |
|--------|------|------------|
| id | UUID | PK, default `gen_random_uuid()` |
| ticket_id | UUID | FK → tickets.id, CASCADE |
| user_id | UUID | FK → users.id, CASCADE |
| message | TEXT | NOT NULL |
| created_at | TIMESTAMPTZ | NOT NULL, default `now()` |
| updated_at | TIMESTAMPTZ | NOT NULL, auto-update |

### ActivityLog

| Column | Type | Constraints |
|--------|------|------------|
| id | UUID | PK, default `gen_random_uuid()` |
| ticket_id | UUID | FK → tickets.id, CASCADE |
| actor_id | UUID | FK → users.id, CASCADE |
| event_type | ActivityEventType | NOT NULL |
| metadata | JSONB | nullable |
| created_at | TIMESTAMPTZ | NOT NULL, default `now()` |

## Enums

| Enum | Values |
|------|--------|
| UserRole | USER, ADMIN |
| TicketStatus | OPEN, IN_PROGRESS, RESOLVED, CLOSED |
| TicketPriority | LOW, MEDIUM, HIGH, URGENT |
| TicketCategory | TECHNICAL, ACCOUNT, BILLING, GENERAL, OTHER |
| ActivityEventType | TICKET_CREATED, TICKET_UPDATED, STATUS_CHANGED, COMMENT_ADDED, TICKET_RESOLVED, TICKET_DELETED, PRIORITY_CHANGED |

## Indexes

| Table | Index | Purpose |
|-------|-------|---------|
| tickets | user_id | User's tickets lookup |
| tickets | status | Filter by status |
| tickets | priority | Filter by priority |
| tickets | category | Filter by category |
| tickets | created_at | Sort by creation date |
| tickets | deleted_at | Exclude soft-deleted |
| tickets | (user_id, status) | User's tickets by status |
| tickets | (user_id, deleted_at) | User's active tickets |
| comments | ticket_id | Comments for a ticket |
| comments | user_id | Comments by a user |
| comments | (ticket_id, created_at) | Chronological comments |
| activity_logs | ticket_id | Activity for a ticket |
| activity_logs | actor_id | Activity by an actor |
| activity_logs | event_type | Filter by event type |
| activity_logs | (ticket_id, created_at) | Chronological activity |

## Referential Actions

All foreign keys use `ON DELETE CASCADE`:

- Deleting a user cascades to their tickets, comments, and activity logs
- Deleting a ticket cascades to its comments and activity logs

## Soft Deletion

Tickets use a `deleted_at` timestamp for soft deletion:

- Non-null `deleted_at` indicates a deleted ticket
- All normal queries filter `WHERE deleted_at IS NULL`
- Preserves complete ticket history for audit purposes

## Migration Strategy

1. Prisma schema defines the source of truth
2. `prisma migrate dev --create-only` generates SQL migrations
3. `prisma migrate deploy` applies migrations to production
4. The `helpdesk` schema is private and not exposed through Supabase Data API

## Schema Isolation

Using `schemas = ["helpdesk"]` in the Prisma datasource ensures all tables are created in the `helpdesk` PostgreSQL schema rather than `public`. This prevents interference with Supabase's internal tables and API exposure.
