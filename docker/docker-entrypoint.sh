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

log info "Veritabani migration'lari uygulaniyor"
node "$PRISMA_CLI" migrate deploy

if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  log info "Ilk yonetici kontrol ediliyor"
  node "$TSX" prisma/seed.ts
fi

log info "Uygulama baslatiliyor"
exec node "$TSX" server.ts
