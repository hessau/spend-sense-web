#!/usr/bin/env bash
# Starts the API for the browser tests on a new, empty database.
# Playwright runs this with the settings from e2e/support/stack.ts. It only ever drops spendsense_e2e.
set -euo pipefail
cd "$SPENDSENSE_API_DIR"

case "$DATABASE_URL" in
  *@127.0.0.1:*/spendsense_e2e | *@localhost:*/spendsense_e2e) ;;
  *) echo "start-api: DATABASE_URL must be spendsense_e2e on this computer, so no other database is used." >&2; exit 1 ;;
esac

docker compose up -d --wait postgres
docker compose exec -T postgres psql -U spendsense -d postgres -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS spendsense_e2e WITH (FORCE)" \
  -c "CREATE DATABASE spendsense_e2e"

# The API's own code, unchanged. The extra feature of its HTTP library lets it trust the certificate in
# SSL_CERT_FILE; a normal build ignores that setting. It is built apart, so no normal build is replaced.
features=reqwest/rustls-tls-native-roots
cargo build --locked --target-dir target/e2e -p spendsense-http --features "$features"
# The API project's own helper for past card statements, which cannot be made through the API.
if [ -n "${ISSUER_CA:-}" ]; then
  cargo test --locked --target-dir target/e2e -p spendsense-postgres --test statement_payments --no-run
  export SSL_CERT_FILE="$ISSUER_CA"
fi
mkdir -p "$(dirname "$API_LOG")"
exec target/e2e/debug/spendsense-http >"$API_LOG"
