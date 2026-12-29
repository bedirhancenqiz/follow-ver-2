#!/bin/sh
# Konteyner acilisi: migration'lar -> (varsa) ilk yonetici -> uygulama.
# Log'lar JSON tek satir; uygulamanin kendi bicimiyle ayni kalir.
set -e

PRISMA_CLI=node_modules/prisma/build/index.js
TSX=node_modules/tsx/dist/cli.mjs

log() {
  # $1 seviye, $2 mesaj
  printf '{"time":"%s","level":"%s","message":"%s","component":"entrypoint"}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%S.000Z)" "$1" "$2"
}

# Migration sahibi yuksek yetkilidir; uygulama sonra kisitli role gecer.
RUNTIME_DATABASE_URL=${DATABASE_URL:-}
if [ -n "${MIGRATE_DATABASE_URL:-}" ]; then
  export DATABASE_URL="$MIGRATE_DATABASE_URL"
fi

log info "Veritabani migration'lari uygulaniyor"
node "$PRISMA_CLI" migrate deploy

if [ -n "${APP_DB_PASSWORD:-}" ] && [ -n "${MIGRATE_DATABASE_URL:-}" ]; then
  log info "Uygulama veritabani rolu hazirlaniyor"
  node scripts/ensure-app-role.mjs
fi

if { [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; } || { [ -n "${SUPER_ADMIN_EMAIL:-}" ] && [ -n "${SUPER_ADMIN_PASSWORD:-}" ]; }; then
  log info "Ilk yonetici kontrol ediliyor"
  node "$TSX" prisma/seed.ts
fi

if [ -n "$RUNTIME_DATABASE_URL" ]; then
  export DATABASE_URL="$RUNTIME_DATABASE_URL"
fi

log info "Uygulama baslatiliyor"
exec node "$TSX" server.ts
