# Architecture

## System Overview

The helpdesk is a full-stack monorepo application with a modular backend and a modern React frontend.

```mermaid
graph TB
    subgraph Client
        FE[Next.js Frontend]
    end

    subgraph API["Express.js Backend"]
        MW[Middleware Layer]
        MOD[Module Layer]
        EVT[Event Dispatcher]
        DAL[Data Access Layer]
    end

    subgraph Database
        PG[(PostgreSQL<br/>Supabase)]
    end

    FE -->|HTTP/REST| MW
    MW --> MOD
    MOD --> EVT
    MOD --> DAL
    EVT --> DAL
    DAL --> PG
```

## Monorepo Structure

```
helpdesk/
├── apps/
│   ├── frontend/        @helpdesk/frontend
│   └── backend/         @helpdesk/backend
└── packages/
    └── contracts/       @helpdesk/contracts
```

**Workspace Manager:** Bun workspaces

**Internal dependencies** use `workspace:*` protocol for automatic resolution.

## Backend Architecture

Modular monolith with clear separation of concerns:

```mermaid
graph LR
    subgraph Request Flow
        REQ[Request] --> CORS
        CORS --> Helmet
        Helmet --> JSON[Body Parser]
        JSON --> Logger
        Logger --> Router
    end

    subgraph Module
        Router --> Controller
        Controller --> Validation
        Validation --> Service
        Service --> EventDispatcher
        Service --> Prisma
        EventDispatcher --> ActivityLog
        ActivityLog --> Prisma
    end

    Prisma --> DB[(PostgreSQL)]
```

### Layer Responsibilities

| Layer | Responsibility |
|-------|---------------|
| **Routes** | HTTP method + path mapping |
| **Controllers** | Request/response handling, calls service |
| **Validation** | Zod schema validation via middleware |
| **Services** | Business logic, authorization, transactions |
| **Data Access** | Prisma ORM queries |
| **Events** | In-process domain event dispatch |
| **Middleware** | Cross-cutting concerns (auth, errors, logging) |

### Module Organization

Each feature module follows a consistent structure:

```
modules/<feature>/
├── <feature>.routes.ts       # Express router
├── <feature>.controller.ts   # Request handling
├── <feature>.service.ts      # Business logic
├── <feature>.schemas.ts      # Zod validation schemas
└── <feature>.types.ts        # Module-specific types
```

## Event Architecture

Lightweight, typed, in-process domain event system with awaitable handlers.

```mermaid
sequenceDiagram
    participant S as Service
    participant TX as Prisma Transaction
    participant ED as Event Dispatcher
    participant AH as Activity Log Handler
    participant DB as Database

    S->>TX: Begin transaction
    TX->>DB: Execute mutation
    S->>ED: dispatch(event, tx)
    ED->>AH: handler(event, tx)
    AH->>DB: Insert activity log
    TX->>DB: Commit transaction
```

### Design Decisions

- **Synchronous dispatch** — handlers are `await`ed inside the service transaction
- **Atomic persistence** — mutation + activity log commit in a single DB transaction
- **No external dependencies** — no Redis, Kafka, or message queues
- **Typed events** — `DomainEvent` interface enforces `type`, `ticketId`, `actorId`, `metadata`
- **Single handler registry** — handlers registered at app boot

### Trade-offs

| Decision | Pro | Con |
|----------|-----|-----|
| In-process events | Simple, atomic, no infra | No async processing |
| Awaitable handlers | Data consistency | Slower mutations |
| Single transaction | No partial failures | Longer lock duration |

## Frontend Architecture

Next.js App Router with server and client components:

- **Layout** — shared shell with navigation
- **Pages** — route-based code splitting
- **Components** — shadcn/ui primitives + custom compositions
- **API Client** — fetch-based, typed requests

## Shared Contracts

The `@helpdesk/contracts` package provides:

- Enums (UserRole, TicketStatus, etc.)
- Validation constants
- Zod schemas for reusable validation
- API response type definitions
- Status transition rules

This avoids duplicating business logic between frontend and backend.

## Deployment Architecture

```mermaid
graph LR
    subgraph Vercel
        FE[Next.js<br/>Frontend]
        BE[Express.js<br/>Backend]
    end

    subgraph Supabase
        PG[(PostgreSQL)]
    end

    User -->|HTTPS| FE
    FE -->|API calls| BE
    BE -->|Direct connection| PG
```

## Key Design Decisions

1. **Express 5** — native async error handling, modern routing
2. **Prisma 6** — type-safe ORM with migration support
3. **Zod 4** — runtime validation shared between client/server
4. **Custom JWT auth** — no dependency on Supabase Auth
5. **Soft deletion** — tickets are never physically removed
6. **Private schema** — `helpdesk` schema isolates from Supabase internals
