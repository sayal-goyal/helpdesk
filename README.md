# Helpdesk

A production-quality mini helpdesk support ticket system built as a Full Stack Developer technical assessment.

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Monorepo | Bun workspaces |
| Frontend | Next.js 15 (App Router) |
| Backend | Express.js 5 |
| Language | TypeScript 5.9 (strict) |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Icons | Lucide |
| Database | PostgreSQL (Supabase) |
| ORM | Prisma 6 |
| Auth | Custom JWT + bcrypt |
| Validation | Zod 4 |
| Testing | Vitest + Supertest |
| API Docs | Swagger/OpenAPI |

## Repository Structure

```
helpdesk/
├── apps/
│   ├── frontend/          # Next.js App Router
│   └── backend/           # Express.js API
├── packages/
│   └── contracts/         # Shared types, enums, schemas
├── docs/                  # Architecture & design docs
├── .github/workflows/     # CI pipeline
└── package.json           # Bun workspace root
```

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) ≥ 1.1
- [Node.js](https://nodejs.org/) ≥ 18
- PostgreSQL database (Supabase recommended)

### Setup

```bash
# Clone the repository
git clone <repo-url>
cd helpdesk

# Install dependencies
bun install

# Configure environment
cp apps/backend/.env.example apps/backend/.env
# Edit apps/backend/.env with your database credentials

cp apps/frontend/.env.example apps/frontend/.env.local
# Edit apps/frontend/.env.local with your API URL

# Generate Prisma client
cd apps/backend && bunx prisma generate && cd ../..

# Run database migrations
cd apps/backend && bunx prisma migrate deploy && cd ../..

# Start development
bun run dev
```

### Available Commands

| Command | Description |
|---------|-------------|
| `bun run dev` | Start all apps in development mode |
| `bun run build` | Build all packages and apps |
| `bun run lint` | Lint all workspaces |
| `bun run typecheck` | Type-check all workspaces |
| `bun run test` | Run all tests |
| `bun run format` | Format code with Prettier |
| `bun run verify` | Run lint + typecheck + test + build |

### API Endpoints

The backend runs on `http://localhost:4000` by default.

- **Health Check:** `GET /api/health`
- **API Docs:** `http://localhost:4000/api/docs`

## Documentation

- [Architecture](docs/architecture.md)
- [Database Design](docs/database-design.md)
- [API Design](docs/api-design.md)
- [Security](docs/security.md)
- [Assessment Requirements](docs/assessment-requirements.md)
- [Implementation Plan](docs/implementation-plan.md)

## License

Private — Technical Assessment
