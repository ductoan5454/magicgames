#!/usr/bin/env bash
# Runs API unit + integration tests against a throwaway database on the configured PostgreSQL server.
# Requires: TEST_DATABASE_URL (database will be dropped and recreated; must contain "test" in its name).
set -euo pipefail
cd "$(dirname "$0")/.."
: "${TEST_DATABASE_URL:?TEST_DATABASE_URL is required}"
dbname="${TEST_DATABASE_URL##*/}"; dbname="${dbname%%\?*}"
[[ "$dbname" == *test* ]] || { echo "Refusing: test database name must contain 'test' (got $dbname)"; exit 1; }
admin_url="${TEST_DATABASE_URL%/*}/postgres"
psql "$admin_url" -v ON_ERROR_STOP=1 -q -c "DROP DATABASE IF EXISTS \"$dbname\" WITH (FORCE);" -c "CREATE DATABASE \"$dbname\";"
[ -f games/dist/manifest.json ] || node scripts/build-games.mjs
cd apps/api
DATABASE_URL="$TEST_DATABASE_URL" npx prisma migrate deploy >/dev/null
npx prisma generate >/dev/null
npx tsc -p tsconfig.build.json
DATABASE_URL="$TEST_DATABASE_URL" node dist/scripts/seed.js >/dev/null
TEST_DATABASE_URL="$TEST_DATABASE_URL" npx vitest run "$@"
