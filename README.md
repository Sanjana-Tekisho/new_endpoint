# DHP — Digital Healthcare Platform

Multi-tenant SaaS platform for hospitals, clinics, and individual doctors. Manages patient appointments, healthcare-provider scheduling, multi-org clinic and hospital management, and real-time notifications.

---

## Architecture

```
apps/web/                  React 19 + Vite SPA
apps/core-api/             Node.js 22 + NestJS  (system of record)
apps/ai-service/           Python 3.12 + FastAPI

packages/types/            Shared TypeScript types
packages/config/           Shared tsconfig + ESLint base

migrations/                Flyway SQL migrations (owned by no single app)
```

**Core API** uses hexagonal (ports-and-adapters) architecture. The domain layer depends on nothing; all infrastructure depends on the domain. Persistence is handled by **Drizzle ORM** targeting the initv2 DHP schema (17 healthcare tables).

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22 LTS | |
| pnpm | 9.x | `corepack enable` |
| Docker + Docker Compose | 24+ | |
| Python | 3.12 | ai-service only |
| AuthPlex | — | Separate Go repo — see below |

---

## Service URLs (local dev)

| Service | URL |
|---|---|
| Web SPA | http://localhost:5173 |
| Core API | http://localhost:3000 |
| Swagger UI | http://localhost:3000/api/docs |
| OpenAPI JSON | http://localhost:3000/api/docs-json |
| AI Service | http://localhost:8000 |
| AuthPlex OIDC | http://localhost:8080 |
| Postgres | localhost:5433 |
| Redis | localhost:6380 |

---

## Environment Variables

### Core API (`.env` in repo root or `apps/core-api/`)

```env
# Database (Drizzle ORM)
DATABASE_URL=postgresql://dhp:dhp_dev_password@localhost:5433/dhp

# Redis
REDIS_URL=redis://:dhp_redis_password@localhost:6380

# OIDC (AuthPlex)
OIDC_ISSUER=http://localhost:8080
OIDC_AUDIENCE=
OIDC_CLIENT_ID=dhp-web
OIDC_TENANT_ID=4aa2670c-2a50-5851-a4e4-f4931e6f49e5
OIDC_JWKS_URI=http://localhost:8080/jwks

# Email (invite flow — required for sending invites)
SENDGRID_API_KEY=SG.xxxx
SENDGRID_FROM_EMAIL=noreply@yourorg.com

# Path to the authplex repo (used by docker-compose build)
AUTHPLEX_PATH=/path/to/authplex
```

### Web (`apps/web/.env.local`)

```env
VITE_API_BASE_URL=http://localhost:3000
VITE_OIDC_ISSUER=http://localhost:8080
VITE_OIDC_CLIENT_ID=dhp-web
VITE_OIDC_REDIRECT_URI=http://localhost:5173/auth/callback
VITE_AUTHPLEX_TENANT_ID=4aa2670c-2a50-5851-a4e4-f4931e6f49e5
```

### AI Service (`apps/ai-service/.env`)

```env
DATABASE_URL=postgresql://dhp:dhp_dev_password@localhost:5433/dhp
CORE_API_URL=http://localhost:3000

# LLM — set one
OPENAI_API_KEY=sk-...
# or
ANTHROPIC_API_KEY=sk-ant-...
LLM_PROVIDER=openai   # or: anthropic
LLM_MODEL=gpt-4o
```

---

## Local Dev Setup (recommended)

Run infrastructure in Docker, apps locally for hot-reload.

### 1. Clone and install dependencies

```bash
git clone https://github.com/Tekisho-Infotech/DHP.git
cd DHP
corepack enable
pnpm install
```

### 2. Clone AuthPlex

AuthPlex is the OIDC identity provider. It lives in a separate repo and is built by Docker Compose.

```bash
git clone https://github.com/Tekisho-Infotech/authplex.git /path/to/authplex
```

Set `AUTHPLEX_PATH` in your `.env` to the absolute path where you cloned it:

```env
AUTHPLEX_PATH=/path/to/authplex
```

### 3. Create environment files

```bash
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
cp apps/ai-service/.env.example apps/ai-service/.env
```

Fill in values marked `change_me` or `sk-...`:

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | Pre-filled for local Docker |
| `REDIS_URL` | Yes | Pre-filled for local Docker |
| `OIDC_*` | Yes | Pre-filled for local AuthPlex |
| `SENDGRID_API_KEY` | Invite emails only | App works without it — invites will fail silently |
| `OPENAI_API_KEY` | AI features only | Required for the AI service |

### 4. Start infrastructure

```bash
# Starts Postgres, Redis, Flyway (migrations), AuthPlex, and registers the OIDC client
docker compose up -d postgres redis flyway create-schemas authplex register-oidc-client

# Wait for all to be healthy (~15s on first run)
docker compose ps
```

> On first run Docker will build the AuthPlex image from `AUTHPLEX_PATH`. This takes 1–2 minutes.

### 5. Bootstrap the super admin

On a fresh database there are no users. Run the bootstrap script once to create the platform organisation and SUPER_ADMIN account:

```bash
./scripts/bootstrap-super-admin.sh
```

Default credentials (override with env vars):

| Field | Default |
|---|---|
| Email | `superadmin@dhp.internal` |
| Password | `SuperAdmin1234!` |
| Role | `SUPER_ADMIN` |

### 6. Start all apps in dev mode

```bash
pnpm dev
```

Or start them individually:

```bash
pnpm --filter @dhp/core-api dev   # NestJS with --watch
pnpm --filter @dhp/web dev        # Vite dev server
pnpm --filter @dhp/ai-service dev # Uvicorn with --reload
```

### 7. Log in

Open http://localhost:5173 and log in with the super admin credentials. The super admin can create organisations and assign org admins via the admin dashboard.

---

## Full Docker Setup

Run everything (including core-api and ai-service) inside Docker.

```bash
docker compose up -d --build
docker compose logs -f core-api
```

The web SPA is served separately (Vite is not in the compose file). Run it locally:

```bash
pnpm --filter @dhp/web dev
```

---

## Running Tests

```bash
pnpm test:unit       # unit tests across all packages (no DB required)
pnpm test:int        # integration tests (Testcontainers spins its own DB)
pnpm typecheck       # TypeScript across all packages
pnpm lint            # ESLint across all packages
```

---

## Auth Flow

The browser never contacts AuthPlex directly. Login is a BFF (Backend For Frontend) flow entirely through the Core API:

```
Browser              Core API (BFF)             AuthPlex (:8080)
  │                        │                          │
  ├─ POST /auth/login ─────►│                          │
  │  { email, password }    ├─ POST /login ────────────►│
  │                         │◄─ { session_token } ──────│
  │                         ├─ GET /authorize ──────────►│
  │                         │  (PKCE + session_token)    │
  │                         │◄─ 302 ?code=... ───────────│
  │                         ├─ POST /token ─────────────►│
  │                         │◄─ { access_token (JWT) } ──│
  │                         │  validate + provision user  │
  │◄─ { access_token, ──────│                          │
  │     principal }         │                          │
```

PKCE is generated and consumed within the same server request — the verifier never leaves the API.

### Testing authenticated endpoints via Swagger

1. Open http://localhost:3000/api/docs
2. Call `POST /auth/login` with your credentials — copy the `access_token`
3. Click **Authorize** (top right) → paste the token
4. All subsequent requests will include `Authorization: Bearer <token>`

---

## Database

Migrations live in `migrations/` and are managed by Flyway. Schema is defined in Drizzle ORM.

| File | Purpose |
|---|---|
| `migrations/V2__authplex_schema.sql` | AuthPlex identity schema |
| `migrations/V3__dhp_schema.sql` | DHP initv2 application schema (17 tables) |
| `apps/core-api/src/shared-kernel/infrastructure/persistence/drizzle/schema/` | Drizzle table definitions (source of truth for TS types) |

```bash
# Apply pending migrations (done automatically by docker compose up flyway)
docker compose run --rm flyway

# Open Drizzle Studio (visual DB browser)
pnpm --filter @dhp/core-api db:studio

# Regenerate Drizzle types after schema changes
pnpm --filter @dhp/core-api db:generate
```

**Schema changes:** add a new file `migrations/V{n}__{description}.sql`. Never edit an already-applied file.

---

## Adding a Feature (Vertical Slice)

```
1. Domain model / value objects  →  src/<context>/domain/model/
2. Outbound port (interface)     →  src/<context>/domain/ports/outbound/
3. Use case (application layer)  →  src/<context>/application/
4. Drizzle repository adapter    →  src/<context>/infrastructure/persistence/drizzle-<entity>.repository.ts
5. Wire via DI                   →  src/<context>/<context>.module.ts
6. HTTP controller               →  src/<context>/infrastructure/http/
7. Shared types / DTOs           →  packages/types/src/
8. Web feature                   →  apps/web/src/features/<feature>/
```

**Rule:** if you import `@nestjs/*`, `drizzle-orm`, or any I/O library inside `domain/` or `application/`, the port is drawn in the wrong place.

---

## Key Conventions

- **Tenant isolation** — every repository query filters by `organisation_id`. All writes include `created_by` (the acting user's UUID).
- **Migrations** — all schema changes go in `migrations/V{n}__{description}.sql`. Never edit an already-applied file.
- **Email normalization** — emails are lowercased at login time to prevent case-sensitivity issues.
- **No dual-write** — domain events are logged via `OutboxEventPublisher`; side effects are async.

---

## Project Docs

| Doc | Contents |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | System topology, auth flow, database diagrams |
| [`docs/components.md`](docs/components.md) | Full inventory of every component |
| [`docs/implementation.md`](docs/implementation.md) | Module breakdown, patterns, development guide |
| [`docs/runbook-dev.md`](docs/runbook-dev.md) | Common failures, debugging, day-to-day operations |

---

## Deployment

- **web** → `pnpm build` → upload `dist/` to S3, invalidate CloudFront
- **core-api / ai-service** → Docker images pushed to ECR, deployed to ECS/Fargate

See `docker-compose.yml` for local service wiring and `apps/*/Dockerfile` for production image definitions.
