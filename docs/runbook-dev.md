# Dev Runbook

Day-to-day operations for local development.

---

## Starting the Stack

### Full cold start (new machine or after `docker volume prune`)

```bash
# 1. Install dependencies
corepack enable && pnpm install

# 2. Copy env files
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local

# 3. Start Postgres + Redis, run Flyway migrations, start AuthPlex
docker compose up -d postgres redis flyway create-schemas authplex register-oidc-client

# 4. Bootstrap the super admin (once per fresh DB)
./scripts/bootstrap-super-admin.sh

# 5. Start all apps
pnpm dev
```

### Subsequent starts

```bash
docker compose up -d postgres redis authplex
pnpm dev
```

---

## Service Health Checks

```bash
# Postgres
docker compose exec postgres pg_isready -U dhp -d dhp

# Redis
docker compose exec redis redis-cli -a dhp_redis_password ping

# AuthPlex
curl -s http://localhost:8080/health | python3 -m json.tool

# Core API
curl -s http://localhost:3000/health
curl -s http://localhost:3000/readiness

# JWKS (should return a non-empty keys array)
curl -s -H "X-Tenant-ID: 4aa2670c-2a50-5851-a4e4-f4931e6f49e5" \
  http://localhost:8080/jwks | python3 -m json.tool
```

---

## Common Failures

### `nest build` produces only `.d.ts` files, no `.js`

**Cause:** Stale `tsconfig.tsbuildinfo` left by a crashed `nest start --watch` process.

```bash
cd apps/core-api
pkill -f "nest.js start" 2>/dev/null; sleep 1
rm -f tsconfig.tsbuildinfo
pnpm build
```

---

### Login returns `Invalid credentials` when credentials are correct

Work through in order:

**1. Is AuthPlex running?**
```bash
curl -s http://localhost:8080/health | python3 -m json.tool
```

**2. Test AuthPlex directly**
```bash
curl -s -X POST http://localhost:8080/login \
  -H "Content-Type: application/json" \
  -d '{"email":"superadmin@dhp.internal","password":"SuperAdmin1234!"}' \
  | python3 -m json.tool
```
Expected: `{ "data": { "session_token": "..." } }`

**3. Is the user's email verified in AuthPlex?**
```bash
docker exec dhp-postgres-1 psql -U dhp -d dhp \
  -c "SELECT email, email_verified FROM authplex.users;"
```
If `email_verified = false`, mark it verified:
```bash
docker exec dhp-postgres-1 psql -U dhp -d dhp \
  -c "UPDATE authplex.users SET email_verified = true WHERE email = 'superadmin@dhp.internal';"
```

**4. Did AuthPlex pick up the new image after a build?**

`docker compose restart authplex` reuses the old image. Always use:
```bash
docker compose up -d --force-recreate authplex
```

---

### `JOSEError: Expected 200 OK from the JSON Web Key Set HTTP response`

**Cause A:** Wrong JWKS URI. Must be `/jwks`, not `/.well-known/jwks.json`:
```
OIDC_JWKS_URI=http://localhost:8080/jwks
```

**Cause B:** JWKS endpoint returns `{"keys":[]}` — missing `X-Tenant-ID` header:
```
OIDC_TENANT_ID=4aa2670c-2a50-5851-a4e4-f4931e6f49e5
```

**Cause C:** AuthPlex hasn't generated a key pair yet (new tenant). Complete one login flow first.

---

### `Identity provider returned an invalid token` (JWT audience mismatch)

`OIDC_AUDIENCE` must be empty or match the JWT `aud` claim (`dhp-web`):
```
OIDC_AUDIENCE=
```
Verify the `aud` claim:
```bash
TOKEN=eyJ...
echo $TOKEN | cut -d. -f2 | base64 -d 2>/dev/null | python3 -m json.tool
```

---

### AuthPlex fails with `"failed to create tenant"` or UUID errors

The correct tenant UUID (deterministic uuid5 of `"dhp"`):
```
4aa2670c-2a50-5851-a4e4-f4931e6f49e5
```
Verify in `docker-compose.yml`:
```yaml
AUTHPLEX_DEFAULT_TENANT_ID: 4aa2670c-2a50-5851-a4e4-f4931e6f49e5
```

---

### Core API starts but all authenticated requests return 401

Check that env vars are loaded. Running bare `node dist/main.js` skips `.env`:

```bash
cd apps/core-api
set -a && source ../../.env && set +a
node dist/main.js
```

Or use the dev command (NestJS loads `.env` automatically):
```bash
pnpm --filter @dhp/core-api dev
```

---

### Flyway migration fails

```bash
# Check Flyway state
docker compose run --rm flyway \
  -url=jdbc:postgresql://postgres:5432/dhp \
  -user=dhp -password=dhp_dev_password \
  -locations=filesystem:/flyway/sql info
```

Common causes:
- **Checksum mismatch** — a previously-applied migration file was edited. Never edit applied migrations.
- **Out-of-order** — a migration with a lower version was added after higher versions ran.
- **Syntax error** — read the error message and fix the SQL.

---

## Database Operations

### Open Drizzle Studio (visual DB browser)

```bash
cd apps/core-api
pnpm db:studio
# Opens at https://local.drizzle.studio
```

### Run a raw SQL query

```bash
docker exec dhp-postgres-1 psql -U dhp -d dhp -c "SELECT * FROM public.organisation LIMIT 5;"
```

### Query the AuthPlex schema

```bash
docker exec dhp-postgres-1 psql -U dhp -d dhp \
  -c "SET search_path=authplex; SELECT id, email, email_verified FROM users;"
```

### Apply new Flyway migrations without a full restart

```bash
docker compose run --rm flyway
```

### Reset the dev database (destructive)

```bash
docker compose down -v          # removes postgres_data and redis_data volumes
docker compose up -d postgres redis flyway create-schemas authplex register-oidc-client
./scripts/bootstrap-super-admin.sh
```

---

## RBAC & User Operations

### Check user_role assignments

```bash
docker exec dhp-postgres-1 psql -U dhp -d dhp -c "
SELECT u.email, r.name AS role, ur.organisation_id, ur.is_active, ur.created_at
FROM public.user_role ur
JOIN public.user u ON u.id = ur.user_id
JOIN public.role r ON r.id = ur.role_id
ORDER BY ur.created_at DESC
LIMIT 20;"
```

### Check feature flags for an org (via RBAC tables)

```bash
docker exec dhp-postgres-1 psql -U dhp -d dhp -c "
SELECT p.feature, p.operation, rp.is_active
FROM public.role_permission rp
JOIN public.permission p ON p.id = rp.permission_id
JOIN public.user_role ur ON ur.id = rp.user_role_id
WHERE ur.organisation_id = 'ORG_ID'
ORDER BY p.feature;"
```

### Bootstrap super admin (idempotent)

```bash
./scripts/bootstrap-super-admin.sh
# Override defaults:
SA_EMAIL=admin@myorg.com SA_PASSWORD=MyPass123! ./scripts/bootstrap-super-admin.sh
```

---

## AuthPlex Operations

### Rebuild AuthPlex with new code

```bash
docker compose build authplex
docker compose up -d --force-recreate authplex   # must use force-recreate, not restart
```

### Check which AuthPlex migrations have been applied

```bash
docker exec dhp-postgres-1 psql -U dhp -d dhp \
  -c "SELECT filename, applied_at FROM authplex.schema_migrations ORDER BY applied_at;"
```

### Inspect seeded AuthPlex data

```bash
docker exec dhp-postgres-1 psql -U dhp -d dhp -c "
SET search_path = authplex;
SELECT id, domain, issuer FROM tenants;
SELECT client_id, client_name, client_type FROM clients;
SELECT email, name, email_verified FROM users;"
```

### Test the full login flow from the terminal

```bash
curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"superadmin@dhp.internal","password":"SuperAdmin1234!"}' \
  | python3 -m json.tool
```

Expected shape:
```json
{
  "access_token": "eyJ...",
  "principal": {
    "userId": "...",
    "organizationId": null,
    "role": "SUPER_ADMIN",
    "subscriptionStatus": "ACTIVE",
    "username": "DHP Super Admin",
    "email": "superadmin@dhp.internal"
  }
}
```

---

## Rebuilding Services

### Rebuild and restart core-api (after code changes)

```bash
cd apps/core-api
pkill -f "nest.js start" 2>/dev/null; sleep 1
rm -f tsconfig.tsbuildinfo
pnpm build
set -a && source ../../.env && set +a && node dist/main.js
```

Or in watch mode (auto-reloads on file save):
```bash
pnpm --filter @dhp/core-api dev
```

### Rebuild the full Docker stack

```bash
docker compose build
docker compose up -d --force-recreate
```

---

## Swagger UI

The interactive API explorer is at **http://localhost:3000/api/docs** whenever core-api is running.

### Authenticate in the UI

1. Expand **auth → POST /auth/login**, click **Try it out**
2. Enter `{"email":"superadmin@dhp.internal","password":"SuperAdmin1234!"}`, execute
3. Copy the `access_token` from the response
4. Click **Authorize** (top-right padlock icon), paste the token, click **Authorize**
5. All subsequent requests in the UI now send `Authorization: Bearer <token>`

### Get the raw OpenAPI spec

```bash
curl -s http://localhost:3000/api/docs-json -o dhp-openapi.json

# List all registered routes
curl -s http://localhost:3000/api/docs-json \
  | python3 -c "import sys,json; [print(m.upper(), p) for p,ms in json.load(sys.stdin)['paths'].items() for m in ms]"
```

---

## Logs

```bash
docker compose logs -f core-api
docker compose logs -f authplex
docker compose logs postgres
docker compose logs flyway
docker compose logs -f          # all services
```

---

## Ports Reference

| Service | Local Port | Notes |
|---|---|---|
| core-api | 3000 | Swagger at `/api/docs` |
| web (Vite) | 5173 | HMR enabled |
| ai-service | 8000 | |
| AuthPlex | 8080 | `/health`, `/jwks` |
| PostgreSQL | 5433 | `dhp` DB; non-default port to avoid conflicts |
| Redis | 6380 | Password: `dhp_redis_password` |
