#!/usr/bin/env bash
# bootstrap-super-admin.sh
#
# Seeds the platform organisation and a SUPER_ADMIN user in the initv2 schema.
# Safe to run multiple times — skips steps that are already done.
#
# Prerequisites:
#   - AuthPlex running at http://localhost:8080
#   - Postgres container dhp-postgres-1 running
#   - curl + jq installed
#
# Usage:
#   ./scripts/bootstrap-super-admin.sh
#   SA_EMAIL=me@example.com SA_PASSWORD=Secret123! ./scripts/bootstrap-super-admin.sh

set -euo pipefail

# ── Config ────────────────────────────────────────────────────────────────────

AUTHPLEX_URL="${AUTHPLEX_URL:-http://localhost:8080}"
TENANT_ID="${TENANT_ID:-4aa2670c-2a50-5851-a4e4-f4931e6f49e5}"
SA_EMAIL="${SA_EMAIL:-superadmin@dhp.internal}"
SA_PASSWORD="${SA_PASSWORD:-SuperAdmin1234!}"
SA_NAME="${SA_NAME:-DHP Super Admin}"

# Fixed UUID for the platform org — keeps the script idempotent across runs.
PLATFORM_ORG_ID="00000000-0000-0000-0000-000000000001"
PLATFORM_ORG_NAME="DHP Platform"

CONTAINER="dhp-postgres-1"
DB_USER="dhp"
DB_NAME="dhp"

psql_exec() {
  docker exec -i "$CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -t -A -c "$1"
}

# ── Preflight ─────────────────────────────────────────────────────────────────

echo "==> Checking AuthPlex..."
if ! curl -sf "${AUTHPLEX_URL}/health" | grep -q '"status":"up"'; then
  echo "ERROR: AuthPlex is not reachable at ${AUTHPLEX_URL}"
  exit 1
fi
echo "    AuthPlex OK"

echo "==> Checking Postgres..."
if ! docker exec "$CONTAINER" pg_isready -U "$DB_USER" -d "$DB_NAME" -q; then
  echo "ERROR: Postgres container ${CONTAINER} is not ready"
  exit 1
fi
echo "    Postgres OK"

# ── Step 1: AuthPlex user ─────────────────────────────────────────────────────

echo ""
echo "==> Step 1: AuthPlex user"

EXISTING_USER_ID=$(psql_exec \
  "SELECT id FROM authplex.users WHERE email = '${SA_EMAIL}' AND tenant_id = '${TENANT_ID}' LIMIT 1;" \
  2>/dev/null || true)

if [ -n "$EXISTING_USER_ID" ]; then
  AUTHPLEX_USER_ID="$EXISTING_USER_ID"
  echo "    Already exists — user ID: ${AUTHPLEX_USER_ID}"
else
  REGISTER_RESP=$(curl -sf -X POST "${AUTHPLEX_URL}/register" \
    -H "X-Tenant-ID: ${TENANT_ID}" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"${SA_EMAIL}\",\"password\":\"${SA_PASSWORD}\",\"name\":\"${SA_NAME}\"}")

  AUTHPLEX_USER_ID=$(echo "$REGISTER_RESP" | jq -r '.data.user_id')
  if [ -z "$AUTHPLEX_USER_ID" ] || [ "$AUTHPLEX_USER_ID" = "null" ]; then
    echo "ERROR: Registration failed — ${REGISTER_RESP}"
    exit 1
  fi
  echo "    Registered — user ID: ${AUTHPLEX_USER_ID}"

  # Mark email verified so login works without an email server
  psql_exec \
    "UPDATE authplex.users SET email_verified = true WHERE id = '${AUTHPLEX_USER_ID}';" \
    > /dev/null
  echo "    Email marked verified"
fi

# ── Step 2: Platform organisation (initv2 schema) ─────────────────────────────

echo ""
echo "==> Step 2: Platform organisation"

psql_exec "
  INSERT INTO public.organisation (
    id, tenant_id, name, display_name,
    city, state, country, email, phone_number, pin_code,
    branding, is_active, created_at, created_by
  )
  VALUES (
    '${PLATFORM_ORG_ID}',
    '${PLATFORM_ORG_ID}',
    '${PLATFORM_ORG_NAME}',
    '${PLATFORM_ORG_NAME}',
    'Unknown', 'Unknown', 'Unknown',
    '${SA_EMAIL}', '0000000000', '000000',
    '{}', true,
    now(), '${PLATFORM_ORG_ID}'
  )
  ON CONFLICT (id) DO NOTHING;
" > /dev/null

echo "    Organisation ready — ID: ${PLATFORM_ORG_ID}"

# ── Step 3: User profile (initv2 public.user) ─────────────────────────────────

echo ""
echo "==> Step 3: User profile (public.user)"

FIRST_NAME=$(echo "$SA_NAME" | awk '{print $1}' | cut -c1-25)
LAST_NAME=$(echo "$SA_NAME" | awk '{for(i=2;i<=NF;i++) printf $i (i<NF?" ":""); print ""}' | cut -c1-25)

psql_exec "
  INSERT INTO public.user (
    id, first_name, last_name, country_code, email,
    is_active, created_at, created_by
  )
  VALUES (
    '${AUTHPLEX_USER_ID}',
    '${FIRST_NAME}',
    NULLIF('${LAST_NAME}', ''),
    'IN',
    '${SA_EMAIL}',
    true, now(), '${AUTHPLEX_USER_ID}'
  )
  ON CONFLICT (id) DO NOTHING;
" > /dev/null

echo "    User profile ready"

# ── Step 4: SUPER_ADMIN role ───────────────────────────────────────────────────

echo ""
echo "==> Step 4: SUPER_ADMIN role"

SUPER_ADMIN_ROLE_ID=$(psql_exec \
  "SELECT id FROM public.role WHERE name = 'SUPER_ADMIN' LIMIT 1;" \
  2>/dev/null || true)

if [ -n "$SUPER_ADMIN_ROLE_ID" ]; then
  echo "    SUPER_ADMIN role already exists — ID: ${SUPER_ADMIN_ROLE_ID}"
else
  SUPER_ADMIN_ROLE_ID=$(psql_exec \
    "INSERT INTO public.role (id, name, is_active, created_at, created_by)
     VALUES (gen_random_uuid(), 'SUPER_ADMIN', true, now(), '${AUTHPLEX_USER_ID}')
     RETURNING id;" \
    2>/dev/null || true)
  echo "    SUPER_ADMIN role created — ID: ${SUPER_ADMIN_ROLE_ID}"
fi

# ── Step 5: SUPER_ADMIN user_role assignment ──────────────────────────────────

echo ""
echo "==> Step 5: SUPER_ADMIN user_role assignment"

EXISTING_UR=$(psql_exec \
  "SELECT id FROM public.user_role WHERE user_id = '${AUTHPLEX_USER_ID}' LIMIT 1;" \
  2>/dev/null || true)

if [ -n "$EXISTING_UR" ]; then
  # Update existing assignment to SUPER_ADMIN role
  psql_exec "
    UPDATE public.user_role
    SET role_id = '${SUPER_ADMIN_ROLE_ID}', is_active = true, updated_at = now(), updated_by = '${AUTHPLEX_USER_ID}'
    WHERE user_id = '${AUTHPLEX_USER_ID}';
  " > /dev/null
  echo "    Updated existing user_role to SUPER_ADMIN"
else
  psql_exec "
    INSERT INTO public.user_role (
      id, user_id, role_id, organisation_id,
      is_active, created_at, created_by
    )
    VALUES (
      gen_random_uuid(),
      '${AUTHPLEX_USER_ID}',
      '${SUPER_ADMIN_ROLE_ID}',
      '${PLATFORM_ORG_ID}',
      true, now(), '${AUTHPLEX_USER_ID}'
    )
    ON CONFLICT DO NOTHING;
  " > /dev/null
  echo "    user_role created"
fi

# ── Done ───────────────────────────────────────────────────────────────────────

echo ""
echo "================================================"
echo "  Bootstrap complete"
echo "================================================"
echo "  Email:    ${SA_EMAIL}"
echo "  Password: ${SA_PASSWORD}"
echo "  Role:     SUPER_ADMIN"
echo "  Org ID:   ${PLATFORM_ORG_ID}"
echo "  Test:     POST http://localhost:3000/auth/login"
echo "================================================"
