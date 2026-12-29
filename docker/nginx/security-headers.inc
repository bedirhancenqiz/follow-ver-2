# Guvenlik basliklari. Hem 80 hem 443 server blogu include eder.
# always: hata yanitlarinda (403/404/5xx) da gonderilir.

# Tarayici icerik turunu tahmin etmesin.
add_header X-Content-Type-Options "nosniff" always;
# Uygulama baska bir sitenin cercevesine alinamaz (clickjacking).
add_header X-Frame-Options "DENY" always;
# Disari referrer sizmasin (uygulama ic agda, adresler bile bilgi tasir).
add_header Referrer-Policy "same-origin" always;
# Kullanilmayan tarayici yetenekleri kapatilir.
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
# Uygulama yalnizca kendi kaynaklarini yukler.
# 'unsafe-inline' Next.js icin gerekli; uretimde 'unsafe-eval' yoktur.
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" always;
