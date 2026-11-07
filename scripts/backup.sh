#!/bin/sh
# Follow yedegi: PostgreSQL dump + yuklenen dosyalar.
# Kullanim (follow/ icinde):  ./scripts/backup.sh [hedef_dizin]
# Varsayilan hedef: ./backups   Saklama: BACKUP_KEEP_DAYS gun (varsayilan 30)
#
# Cron ornegi (her gece 02:30):
#   30 2 * * * cd /opt/follow/follow && ./scripts/backup.sh >> /var/log/follow-backup.log 2>&1
set -eu

COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.prod.yml}
DEST=${1:-./backups}
KEEP_DAYS=${BACKUP_KEEP_DAYS:-30}
STAMP=$(date +%Y%m%d-%H%M%S)

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

# .env'deki POSTGRES_* degerleri compose tarafindan konteynere zaten verilir;
# burada yalnizca dosya adlari icin okunur.
[ -f .env ] && . ./.env

DB_NAME=${POSTGRES_DB:-follow}
DB_USER=${POSTGRES_USER:-follow}

mkdir -p "$DEST"

DB_FILE="$DEST/follow-db-$STAMP.sql.gz"
FILES_FILE="$DEST/follow-uploads-$STAMP.tar.gz"

echo "> [$STAMP] Veritabani yedekleniyor: $DB_FILE"
# pg_dump konteyner icinde calisir; host'ta postgres istemcisi gerekmez.
compose exec -T postgres pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists \
  | gzip -9 > "$DB_FILE"

echo "> Yuklenen dosyalar yedekleniyor: $FILES_FILE"
# Uploads volume'u app konteynerinde /data/uploads altinda bagli.
compose exec -T app tar -C /data -cf - uploads | gzip -9 > "$FILES_FILE"

# Bos/bozuk yedek birakma: iki dosya da dolu olmali.
for f in "$DB_FILE" "$FILES_FILE"; do
  if [ ! -s "$f" ]; then
    echo "HATA: $f bos olustu, yedek basarisiz." >&2
    exit 1
  fi
done

echo "> Boyutlar:"
ls -lh "$DB_FILE" "$FILES_FILE" | awk '{print "   " $9 "  " $5}'

echo "> $KEEP_DAYS gunden eski yedekler siliniyor"
find "$DEST" -name 'follow-db-*.sql.gz' -type f -mtime "+$KEEP_DAYS" -print -delete
find "$DEST" -name 'follow-uploads-*.tar.gz' -type f -mtime "+$KEEP_DAYS" -print -delete

echo "> Yedek tamam: $STAMP"
