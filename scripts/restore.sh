#!/bin/sh
# Follow geri yukleme. DIKKAT: mevcut veritabani icerigi ve yuklenen dosyalar degisir.
# Kullanim (follow/ icinde):
#   ./scripts/restore.sh backups/follow-db-20260904-023000.sql.gz \
#                        backups/follow-uploads-20260904-023000.tar.gz
# Ikinci parametre verilmezse yalnizca veritabani geri yuklenir.
set -eu

COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.prod.yml}
DB_BACKUP=${1:-}
FILES_BACKUP=${2:-}

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

if [ -z "$DB_BACKUP" ]; then
  echo "Kullanim: $0 <db-yedegi.sql.gz> [uploads-yedegi.tar.gz]" >&2
  exit 1
fi
if [ ! -f "$DB_BACKUP" ]; then
  echo "HATA: $DB_BACKUP bulunamadi." >&2
  exit 1
fi
if [ -n "$FILES_BACKUP" ] && [ ! -f "$FILES_BACKUP" ]; then
  echo "HATA: $FILES_BACKUP bulunamadi." >&2
  exit 1
fi

[ -f .env ] && . ./.env
DB_NAME=${POSTGRES_DB:-follow}
DB_USER=${POSTGRES_USER:-follow}

printf 'Mevcut veriler bu yedekle DEGISTIRILECEK. Devam edilsin mi? [evet/hayir] '
read -r answer
[ "$answer" = "evet" ] || { echo "Iptal edildi."; exit 1; }

# Uygulama durdurulur: geri yukleme sirasinda yazma olmamali.
echo "> Uygulama durduruluyor"
compose stop app nginx

echo "> Veritabani geri yukleniyor: $DB_BACKUP"
# Yedek --clean --if-exists ile alindigi icin mevcut nesneleri kendisi dusurur.
gunzip -c "$DB_BACKUP" | compose exec -T postgres psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1

if [ -n "$FILES_BACKUP" ]; then
  echo "> Yuklenen dosyalar geri yukleniyor: $FILES_BACKUP"
  # Once mevcut icerik temizlenir, sonra arsiv acilir (app durmus haldeyken).
  # --entrypoint sart: imajin entrypoint'i migration calistirip sunucuyu baslatirdi.
  compose run --rm --no-deps --entrypoint sh -T app \
    -c 'rm -rf /data/uploads/* /data/uploads/.[!.]* 2>/dev/null || true'
  gunzip -c "$FILES_BACKUP" | compose run --rm --no-deps --entrypoint tar -T app -C /data -xf -
fi

echo "> Uygulama baslatiliyor (migration'lar acilista uygulanir)"
compose start app nginx

echo "> Geri yukleme tamam."
