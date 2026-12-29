#!/bin/sh
# Follow yedegi: PostgreSQL dump + yuklenen dosyalar. Cikti AES-256 ile sifrelenir.
# Kullanim (follow/ icinde):  ./scripts/backup.sh [hedef_dizin]
# Varsayilan hedef: ./backups   Saklama: BACKUP_KEEP_DAYS gun (varsayilan 30)
# BACKUP_PASSPHRASE zorunludur.
#
# Cron ornegi (her gece 02:30):
#   30 2 * * * cd /opt/follow/follow && ./scripts/backup.sh >> /var/log/follow-backup.log 2>&1
set -eu

COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.prod.yml}
DEST=${1:-./backups}
KEEP_DAYS=${BACKUP_KEEP_DAYS:-30}
STAMP=$(date +%Y%m%d-%H%M%S)

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

# .env kabuk olarak source EDILMEZ: icine yazilmis bir komut calismasin.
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

DB_NAME=${POSTGRES_DB:-$(load_env_value POSTGRES_DB)}
DB_NAME=${DB_NAME:-follow}
DB_USER=${POSTGRES_USER:-$(load_env_value POSTGRES_USER)}
DB_USER=${DB_USER:-follow}
KEEP_DAYS=${BACKUP_KEEP_DAYS:-$(load_env_value BACKUP_KEEP_DAYS)}
KEEP_DAYS=${KEEP_DAYS:-30}
PASSPHRASE=${BACKUP_PASSPHRASE:-$(load_env_value BACKUP_PASSPHRASE)}

if [ -z "$PASSPHRASE" ]; then
  echo "HATA: BACKUP_PASSPHRASE tanimli degil; sifresiz yedek alinmaz." >&2
  exit 1
fi

mkdir -p "$DEST"

DB_FILE="$DEST/follow-db-$STAMP.sql.gz.enc"
FILES_FILE="$DEST/follow-uploads-$STAMP.tar.gz.enc"

echo "> [$STAMP] Veritabani yedekleniyor: $DB_FILE"
compose exec -T postgres pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:PASSPHRASE -out "$DB_FILE"

echo "> Yuklenen dosyalar yedekleniyor: $FILES_FILE"
compose exec -T app tar -C /data -cf - uploads | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:PASSPHRASE -out "$FILES_FILE"

for f in "$DB_FILE" "$FILES_FILE"; do
  if [ ! -s "$f" ]; then
    echo "HATA: $f bos olustu, yedek basarisiz." >&2
    exit 1
  fi
done

echo "> Boyutlar:"
ls -lh "$DB_FILE" "$FILES_FILE" | awk '{print "   " $9 "  " $5}'

echo "> $KEEP_DAYS gunden eski yedekler siliniyor"
find "$DEST" -name 'follow-db-*.sql.gz.enc' -type f -mtime "+$KEEP_DAYS" -print -delete
find "$DEST" -name 'follow-uploads-*.tar.gz.enc' -type f -mtime "+$KEEP_DAYS" -print -delete

echo "> Yedek tamam: $STAMP"
