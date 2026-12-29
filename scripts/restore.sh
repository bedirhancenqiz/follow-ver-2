#!/bin/sh
# Follow geri yukleme. DIKKAT: mevcut veritabani icerigi ve yuklenen dosyalar degisir.
# Kullanim (follow/ icinde):
#   ./scripts/restore.sh backups/follow-db-20260904-023000.sql.gz.enc \
#                        backups/follow-uploads-20260904-023000.tar.gz.enc
# Ikinci parametre verilmezse yalnizca veritabani geri yuklenir.
set -eu

COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.prod.yml}
DB_BACKUP=${1:-}
FILES_BACKUP=${2:-}

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

load_env_value() {
  key=$1
  [ -f .env ] || return 0
  line=$(grep -E "^${key}=" .env | tail -n 1 || true)
  [ -n "$line" ] || return 0
  val=${line#*=}
  val=${val#\"}
  val=${val%\"}
  val=${val#\'}
  val=${val%\'}
  printf '%s' "$val"
}

if [ -z "$DB_BACKUP" ]; then
  echo "Kullanim: $0 <db-yedegi> [uploads-yedegi]" >&2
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

DB_NAME=${POSTGRES_DB:-$(load_env_value POSTGRES_DB)}
DB_NAME=${DB_NAME:-follow}
DB_USER=${POSTGRES_USER:-$(load_env_value POSTGRES_USER)}
DB_USER=${DB_USER:-follow}
PASSPHRASE=${BACKUP_PASSPHRASE:-$(load_env_value BACKUP_PASSPHRASE)}

decrypt() {
  src=$1
  case "$src" in
    *.enc)
      if [ -z "$PASSPHRASE" ]; then
        echo "HATA: sifreli yedek icin BACKUP_PASSPHRASE gerekli." >&2
        exit 1
      fi
      openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:PASSPHRASE -in "$src"
      ;;
    *)
      echo "HATA: yalnizca .enc yedekleri kabul edilir." >&2
      exit 1
      ;;
  esac
}

printf 'Mevcut veriler bu yedekle DEGISTIRILECEK. Devam edilsin mi? [evet/hayir] '
read -r answer
[ "$answer" = "evet" ] || { echo "Iptal edildi."; exit 1; }

echo "> Uygulama durduruluyor"
compose stop app nginx

echo "> Veritabani geri yukleniyor: $DB_BACKUP"
decrypt "$DB_BACKUP" | gunzip -c | compose exec -T postgres psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1

if [ -n "$FILES_BACKUP" ]; then
  echo "> Yuklenen dosyalar geri yukleniyor: $FILES_BACKUP"
  compose run --rm --no-deps --entrypoint sh -T app \
    -c 'rm -rf /data/uploads/* /data/uploads/.[!.]* 2>/dev/null || true'
  decrypt "$FILES_BACKUP" | gunzip -c | compose run --rm --no-deps --entrypoint tar -T app -C /data -xf -
fi

echo "> Uygulama baslatiliyor (migration'lar acilista uygulanir)"
compose start app nginx

echo "> Geri yukleme tamam."
