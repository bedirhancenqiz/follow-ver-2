#!/bin/sh
# Ag kisiti kabul testi: nginx ve uygulama katmanlari AYRI AYRI sinanir.
#
# Kullanim (follow/ icinde, yigin ayaktayken):
#   docker compose -f docker-compose.prod.yml up -d
#   ./scripts/test-network.sh
#
# nginx'e dogrudan istek atilir; izinli/izinsiz IP taklidi X-Forwarded-For ile yapilir.
# NOT: bu ancak TRUST_PROXY test IP'sini kapsiyorsa anlamlidir; aksi halde nginx'in
# kendi allow/deny'i soket adresine bakar (gercek senaryo budur).
set -eu

BASE=${BASE_URL:-http://127.0.0.1}
COMPOSE=${COMPOSE_FILE:-docker-compose.prod.yml}
fails=0

check() {
  name=$1; expected=$2; actual=$3
  if [ "$actual" = "$expected" ]; then
    echo "  ✓ $name ($actual)"
  else
    echo "  ✗ $name — beklenen $expected, gelen $actual"
    fails=$((fails + 1))
  fi
}

echo "1) nginx katmani"

# nginx konteynerinin ICINDEN, izinli olmayan bir kaynak IP taklidi ile:
code=$(docker compose -f "$COMPOSE" exec -T nginx \
  wget -q -O /dev/null -S --header="X-Forwarded-For: 8.8.8.8" "$BASE/login" 2>&1 \
  | awk '/HTTP\//{print $2; exit}' || true)
check "izinsiz IP -> 403 beklenir (nginx soket adresine bakar)" "403" "${code:-yok}"

code=$(docker compose -f "$COMPOSE" exec -T nginx \
  wget -q -O /dev/null -S "$BASE/nginx-health" 2>&1 \
  | awk '/HTTP\//{print $2; exit}' || true)
check "saglik ucu yerelden 200" "200" "${code:-yok}"

echo "2) uygulama katmani (nginx atlanarak, app konteynerine dogrudan)"

code=$(docker compose -f "$COMPOSE" exec -T app \
  node -e "fetch('http://127.0.0.1:3000/login',{headers:{'x-forwarded-for':'8.8.8.8'}}).then(r=>{console.log(r.status)}).catch(()=>console.log('yok'))" 2>/dev/null || echo yok)
check "izinsiz IP -> 403" "403" "$code"

code=$(docker compose -f "$COMPOSE" exec -T app \
  node -e "fetch('http://127.0.0.1:3000/login',{headers:{'x-forwarded-for':'10.0.0.9'}}).then(r=>{console.log(r.status)}).catch(()=>console.log('yok'))" 2>/dev/null || echo yok)
check "izinli IP -> 200" "200" "$code"

echo "3) socket.io el sikismasi"
code=$(docker compose -f "$COMPOSE" exec -T app \
  node -e "fetch('http://127.0.0.1:3000/socket.io/?EIO=4&transport=polling',{headers:{'x-forwarded-for':'8.8.8.8'}}).then(r=>console.log(r.status)).catch(()=>console.log('yok'))" 2>/dev/null || echo yok)
check "izinsiz IP -> 403" "403" "$code"

echo "4) guvenlik basliklari (nginx)"
headers=$(docker compose -f "$COMPOSE" exec -T nginx \
  wget -q -O /dev/null -S --header="X-Forwarded-For: 10.0.0.9" "$BASE/login" 2>&1 || true)
for h in X-Content-Type-Options X-Frame-Options Referrer-Policy Content-Security-Policy; do
  if echo "$headers" | grep -qi "$h:"; then
    echo "  ✓ $h var"
  else
    echo "  ✗ $h eksik"
    fails=$((fails + 1))
  fi
done

echo
if [ "$fails" -eq 0 ]; then
  echo "Tum ag kisiti kontrolleri gecti."
else
  echo "$fails kontrol basarisiz."
  exit 1
fi
