# Follow — sanal sunucuya kurulum

Bu kılavuz, Follow uygulamasını şirket VPN/LAN üzerinden erişilen bir **Linux sanal sunucuya** (VPS/VM) Docker ile kurmak içindir.

## Gereksinimler

| Bileşen         | Önerilen                                     |
| --------------- | -------------------------------------------- |
| İşletim sistemi | Ubuntu 22.04/24.04 LTS                       |
| CPU/RAM         | 8 vCPU, 16 GB RAM (yaklaşık 200 kullanıcı)   |
| Disk            | 100 GB + yedek alanı                         |
| Yazılım         | Docker Engine 24+, Docker Compose v2         |
| Ağ              | Statik iç IP, yalnızca şirket ağından erişim |

## 1. Sunucuyu hazırlayın

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ca-certificates
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# Oturumu kapatıp açın
```

Projeyi klonlayın:

```bash
git clone git@github.com:aygokce/follow.git
cd follow
```

## 2. Ortam dosyasını oluşturun

```bash
cp .env.example .env
nano .env
```

**Zorunlu alanlar (üretim):**

- `POSTGRES_PASSWORD` — güçlü parola (`openssl rand -hex 24`)
- `AUTH_SECRET` — `openssl rand -base64 32`
- `APP_URL` — kullanıcıların gireceği adres (ör. `https://follow.sirket.local`)
- `ALLOWED_NETWORKS` — ofis/VPN CIDR listesi (ör. `10.0.0.0/8,192.168.0.0/16`)
- `BIND_ADDR` — sunucunun **iç ağ** IP’si (dış arayüze bağlamayın)
- `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` — ilk süper yönetici (SMTP paneli için)

**SMTP (e-posta):** İsterseniz burada tanımlayın; süper yönetici sonra arayüzden de girebilir.

```env
SMTP_HOST=mail.sirket.local
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=...
SMTP_PASSWORD=...
SMTP_FROM="Follow <follow@sirket.local>"
MAIL_ALLOWED_DOMAINS=sirket.local
DUE_REMINDERS=on
```

## 3. HTTPS (önerilir)

Wi-Fi/LAN üzerinde oturum cookie’leri için TLS kullanın:

```bash
./scripts/make-cert.sh follow.sirket.local 10.0.0.5
```

`.env` içinde:

```env
ENABLE_HTTPS=true
APP_URL=https://follow.sirket.local
HTTP_PORT=80
HTTPS_PORT=443
```

## 4. Uygulamayı başlatın

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

İlk açılışta migration’lar ve seed (süper yönetici) otomatik çalışır.

Kontrol:

```bash
curl -s http://127.0.0.1/api/health
# veya nginx üzerinden iç IP ile
```

## 5. Süper yönetici ve e-posta ayarları

1. `APP_URL` adresinden giriş yapın (`SUPER_ADMIN_EMAIL`).
2. Sol menü → **E-posta** → SMTP bilgilerini kaydedin.
3. **Test gönder** ile doğrulayın.
4. **Şablonları düzenle** ile konu/giriş metinlerini markanıza göre ayarlayın.

Otomatik e-postalar:

- Görev atama ve yeni görev (proje sahipleri)
- Vade hatırlatmaları (`DUE_REMINDERS=on`, `DUE_REMINDER_HOUR`)
- Kullanıcı tercihleri: Ayarlar → Bildirimler

## 6. Güncelleme

```bash
cd follow
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Veritabanı migration’ları konteyner açılışında `prisma migrate deploy` ile uygulanır.

## 7. Yedekleme

Periyodik PostgreSQL yedeği:

```bash
./scripts/backup.sh
```

`BACKUP_KEEP_DAYS` ile saklama süresi `.env` üzerinden ayarlanır. Yedekleri sunucu dışına kopyalayın.

## 8. Güvenlik özeti

- Yalnızca `nginx` portu dışarı açılır; `postgres` ve `app` internal kalır.
- `ALLOWED_NETWORKS` boş bırakılmamalı (üretimde uygulama reddeder).
- SMTP şifresi veritabanında saklanır; sunucu erişimini sınırlandırın.
- Süper yönetici hesabını MFA’lı e-posta ve güçlü parola ile koruyun.

## Sorun giderme

| Belirti          | Olası çözüm                                                         |
| ---------------- | ------------------------------------------------------------------- |
| 403 Erişim       | İstemci IP’si `ALLOWED_NETWORKS` dışında; VPN veya CIDR güncelleyin |
| E-posta gitmiyor | E-posta → SMTP + test; log: `docker compose logs app`               |
| Sağlık 503       | `docker compose logs postgres`; disk doluluğu                       |
| Oturum düşüyor   | `APP_URL` ile gerçek adres eşleşmeli (`AUTH_URL` aynı)              |

Detaylı mimari için kök dizindeki `README.md` dosyasına bakın.
