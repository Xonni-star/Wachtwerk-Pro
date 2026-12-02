#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
fail=0
check() { if [ "$2" = "1" ]; then echo "OK   $1"; else echo "FAIL $1"; fail=1; fi; }
[ -f .env ] && check ".env vorhanden" 1 || check ".env vorhanden" 0
grep -q '^SEED_DEMO=false' .env && check "SEED_DEMO=false" 1 || check "SEED_DEMO=false" 0
grep -q '^COOKIE_SECURE=true' .env && check "COOKIE_SECURE=true" 1 || check "COOKIE_SECURE=true" 0
grep -Eq '^ADMIN_PASSWORD=.{16,}' .env && check "ADMIN_PASSWORD stark" 1 || check "ADMIN_PASSWORD stark" 0
grep -Eq '^POSTGRES_PASSWORD=.{20,}' .env && check "POSTGRES_PASSWORD stark" 1 || check "POSTGRES_PASSWORD stark" 0
grep -Eq '^SMTP_HOST=.+' .env && check "SMTP_HOST gesetzt" 1 || check "SMTP_HOST gesetzt" 0
grep -Eq '^DOMAIN=.+' .env && check "DOMAIN gesetzt" 1 || check "DOMAIN gesetzt" 0
docker compose -f docker-compose.yml -f docker-compose.prod.yml config >/dev/null && check "Compose valide" 1 || check "Compose valide" 0
if command -v curl >/dev/null; then curl -fsS https://"$(grep '^DOMAIN=' .env | cut -d= -f2)/api/health" >/dev/null 2>&1 && check "HTTPS Healthcheck" 1 || check "HTTPS Healthcheck" 0; fi
exit $fail
