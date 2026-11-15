#!/bin/sh
# Ic ag icin kendinden imzali (self-signed) HTTPS sertifikasi uretir.
#
# Kullanim (follow/ icinde):
#   ./scripts/make-cert.sh follow.sirket.local 10.0.0.5
#
# Ilk arguman kullanicilarin tarayiciya yazdigi ad, sonrakiler ek ad/IP'lerdir.
# Cikti: docker/nginx/certs/server.crt ve server.key (git'e girmez).
# Sirketinizin kendi CA'si varsa bu betik yerine oradan sertifika alin; kendinden imzali
# sertifikada tarayicilar uyari gosterir (server.crt istemcilere guvenilir olarak dagitilabilir).
set -eu

if [ $# -lt 1 ]; then
  echo "Kullanim: $0 <alan-adi> [ek-ad-veya-ip ...]" >&2
  exit 1
fi

DIR="$(cd "$(dirname "$0")/.." && pwd)/docker/nginx/certs"
DAYS="${CERT_DAYS:-825}"
CN="$1"

SAN=""
for name in "$@"; do
  case "$name" in
    *[!0-9.]*) entry="DNS:$name" ;;
    *) entry="IP:$name" ;;
  esac
  SAN="${SAN:+$SAN,}$entry"
done

if [ -e "$DIR/server.key" ] && [ "${FORCE:-}" != "1" ]; then
  echo "$DIR/server.key zaten var. Uzerine yazmak icin FORCE=1 ile calistirin." >&2
  exit 1
fi

mkdir -p "$DIR"
umask 077
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days "$DAYS" \
  -subj "/CN=$CN" -addext "subjectAltName=$SAN" \
  -keyout "$DIR/server.key" -out "$DIR/server.crt"
# nginx konteyneri dosyalari salt-okunur baglar; anahtar yalnizca sahibince okunur kalir.
chmod 644 "$DIR/server.crt"
chmod 600 "$DIR/server.key"

echo "Sertifika uretildi: $DIR/server.crt ($SAN, $DAYS gun)"
echo "Sonraki adim: .env icinde ENABLE_HTTPS=true ve APP_URL=https://$CN yapip nginx'i yeniden baslatin."
