# Follow — Şirket Sunucusuna Kurulum

Bu doküman Follow'un şirket sunucusuna (on-prem) Docker ile kurulumunu anlatır.
**Tüm komutlar depo içindeki `follow/` klasöründe çalıştırılır.**

Uygulama internete açılmaz; yalnızca şirket ağından (LAN/VPN) erişilir.

---

## 1. Gereksinimler

| Bileşen | En az                                           |
| ------- | ----------------------------------------------- |
| İşlemci | 8 CPU (yaklaşık 200 kullanıcı)                  |
| Bellek  | 16 GB RAM                                       |
| Disk    | 100 GB (veritabanı + yüklenen dosyalar + yedek) |
| İşletim | Docker çalıştıran herhangi bir Linux            |
| Docker  | Docker Engine 24+ ve Docker Compose v2          |

Ayrıntılı hız sınırları, havuz ve kota: [KAPASITE.md](KAPASITE.md).

Docker kurulu mu:

```bash
docker --version && docker compose version
```

İmaj derlemesi (`docker compose build`) sırasında sunucunun npm ve Docker Hub'a
erişimi olmalıdır. İnternet erişimi olmayan bir sunucuya kurulum yapacaksanız
imajı erişimi olan bir makinede derleyip `docker save` / `docker load` ile taşıyın:

```bash
# internete erişen makinede
docker compose -f docker-compose.prod.yml build
docker pull postgres:16-alpine && docker pull nginx:1.27-alpine
docker save follow-app:latest postgres:16-alpine nginx:1.27-alpine | gzip > follow-images.tar.gz

# sunucuda
gunzip -c follow-images.tar.gz | docker load
docker compose -f docker-compose.prod.yml up -d --no-build
```

Çalışma zamanında sunucunun internete **hiç** ihtiyacı yoktur: yazı tipi imaja gömülüdür,
harici CDN/SaaS kullanılmaz, Next.js ve Prisma'nın sürüm/telemetri sorguları kapalıdır.

---

## 2. Dosyaları sunucuya alın

Teslim paketi (`follow-teslim-<tarih>.tar.gz`) ile:

```bash
sudo mkdir -p /opt/follow && sudo chown "$USER" /opt/follow
tar -xzf follow-teslim-<tarih>.tar.gz -C /opt/follow
cd /opt/follow/follow
```

Paketin bütünlüğü yanındaki `.sha256` dosyasıyla doğrulanır: `sha256sum -c follow-teslim-<tarih>.tar.gz.sha256`.

Depoya erişiminiz varsa paket yerine `git clone <depo-adresi> /opt/follow` da kullanılabilir.

---

## 3. `.env` dosyasını doldurun

```bash
cp .env.example .env
```

`AUTH_SECRET` ve veritabanı parolası üretin:

```bash
openssl rand -base64 32   # AUTH_SECRET
openssl rand -hex 24      # POSTGRES_PASSWORD
```

> Veritabanı parolası bağlantı adresinin (URL) içine yazılır; `/ + = @ :` gibi karakterler
> adresi bozar ve uygulama veritabanına bağlanamaz. Bu yüzden parolayı `-hex` ile üretin.

Doldurulması **zorunlu** alanlar:

| Değişken            | Açıklama                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD` | Veritabanı parolası. Üretilmiş, güçlü, yalnızca harf/rakam içeren bir değer.                        |
| `AUTH_SECRET`       | Oturum imzalama anahtarı (`openssl rand -base64 32`).                                               |
| `APP_URL`           | Kullanıcıların eriştiği adres, ör. `http://follow.sirket.local`. E-posta linkleri buradan üretilir. |
| `ALLOWED_NETWORKS`  | İzinli CIDR listesi, ör. `10.0.0.0/8,192.168.0.0/16`. Dışındaki her IP **403** alır.                |
| `BIND_ADDR`         | nginx'in bağlanacağı **iç ağ** arayüzü, ör. `10.0.0.5`. `0.0.0.0` bırakmayın.                       |

İlk yönetici hesabı için (ilk açılışta oluşturulur):

| Değişken         | Açıklama                                           |
| ---------------- | -------------------------------------------------- |
| `ADMIN_EMAIL`    | Yönetici e-posta adresi                            |
| `ADMIN_PASSWORD` | En az 12 karakter; büyük harf, küçük harf ve rakam |
| `ADMIN_NAME`     | Görünen ad                                         |

Şirket SMTP sunucunuz varsa `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`,
`SMTP_FROM` alanlarını da doldurun. **`SMTP_HOST` boşsa uygulama çalışır**, yalnızca
e-posta gönderilmez. Davet ve şifre sıfırlama bağlantıları loga yazılmaz.

---

## 4. Ayağa kaldırın

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

İlk açılışta sırasıyla:

1. PostgreSQL sağlıklı duruma gelir,
2. app konteyneri `prisma migrate deploy` ile şemayı kurar,
3. `ADMIN_EMAIL` / `ADMIN_PASSWORD` doluysa ilk yönetici oluşturulur,
4. custom server (Next.js + Socket.io, tek süreç) başlar,
5. nginx `BIND_ADDR:HTTP_PORT` üzerinden hizmet verir.

Durumu izleyin:

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f app
```

Üç servis de `healthy` görünmelidir. Tarayıcıdan `APP_URL` adresine gidip
`ADMIN_EMAIL` / `ADMIN_PASSWORD` ile giriş yapın ve **parolayı profil sayfasından
hemen değiştirin**.

### İlk admin'i sonradan oluşturmak

`.env`'e `ADMIN_*` alanlarını yazıp app konteynerini yeniden başlatmak yeterlidir:

```bash
docker compose -f docker-compose.prod.yml up -d app
```

Var olan hesap tekrar oluşturulmaz.

---

## 5. Ağ kısıtı ve güvenlik duvarı

Erişim üç katmanda sınırlanır:

1. **nginx** — `ALLOWED_NETWORKS`'ten üretilen `allow … ; deny all;` blokları; dışarıdakilere 403.
2. **Uygulama (`server.ts`)** — aynı listeyi ikinci kez kontrol eder. Üretimde liste boş veya
   geçersizse uygulama **başlamaz** (log'da "ALLOWED_NETWORKS tanımlı değil" görürsünüz);
   yanlışlıkla herkese açık çalışmaz.
3. **Compose ağı** — `app` ve `postgres` portları host'a **yayınlanmaz**; yalnızca
   iç ağda birbirlerini görürler. Dışarıya bakan tek servis nginx'tir.

> **Güvenlik duvarı notu**
> Sunucuda **80/443 portları yalnızca LAN/VPN ağlarına açık olmalıdır.** Bu portları
> internete veya kurum dışı ağlara açmayın. Uzaktan (ofis dışından) erişim gerekiyorsa
> kullanıcılar **şirket VPN'ine bağlanır**; uygulama için ayrıca bir dış kapı açılmaz.
> `BIND_ADDR` değerini iç ağa bakan arayüzün IP'si yapmak (ör. `10.0.0.5`) bu kuralın
> ilk adımıdır — böylece nginx dış arayüzü hiç dinlemez.

Örnek (ufw ile, iç ağ `10.0.0.0/8`):

```bash
sudo ufw allow from 10.0.0.0/8 to any port 80 proto tcp
sudo ufw allow from 10.0.0.0/8 to any port 443 proto tcp
sudo ufw deny 80
sudo ufw deny 443
```

`ALLOWED_NETWORKS` değiştiğinde nginx'i ve uygulamayı yeniden başlatın:

```bash
docker compose -f docker-compose.prod.yml up -d app nginx
```

---

## 6. HTTPS

**Wi-Fi üzerinden erişilen kurulumda HTTPS'i açın.** HTTP'de şifreler ve oturum cookie'si
aynı ağdaki herkesin dinleyebileceği şekilde düz metin dolaşır.

Şirket CA'nız yoksa kendinden imzalı sertifika üretin (ad ve sunucu IP'sini kendinize göre yazın):

```bash
./scripts/make-cert.sh follow.sirket.local 10.0.0.5
```

Tarayıcılar kendinden imzalı sertifikada uyarı gösterir; `docker/nginx/certs/server.crt`
dosyasını istemcilere "güvenilir sertifika" olarak dağıtırsanız uyarı kalkar.

Elinizde sertifika varsa şu adlarla koyun:

```bash
cp sunucu.crt docker/nginx/certs/server.crt
cp sunucu.key docker/nginx/certs/server.key
chmod 600 docker/nginx/certs/server.key
```

`.env` içinde:

```
ENABLE_HTTPS=true
APP_URL=https://follow.sirket.local
```

Uygulayın:

```bash
docker compose -f docker-compose.prod.yml up -d nginx app
```

`ENABLE_HTTPS=false` iken 443 sunucu bloğu hiç üretilmez. Sertifika dosyaları
`.gitignore` içindedir, sürüme girmez.

> HTTPS açıkken 80 portuna gelen istekler **HTTPS'e yönlendirilir** (308); uygulama HTTP
> üzerinden servis edilmez. `HTTPS_PORT` 443 değilse yönlendirme adresine port eklenir.

---

## 7. Güncelleme

```bash
cd /opt/follow/follow
./scripts/backup.sh                                    # önce yedek alın
git pull                                               # veya yeni teslim paketini açın (aşağıya bakın)
docker compose -f docker-compose.prod.yml up -d --build
```

Teslim paketiyle güncellerken paketi aynı klasörün üzerine açın:
`tar -xzf follow-teslim-<tarih>.tar.gz -C /opt/follow`. Paket `.env` dosyasını ve
`docker/nginx/certs/` klasörünü içermez, bu yüzden ayarlarınız ve sertifikanız korunur.

Bekleyen veritabanı migration'ları konteyner açılışında otomatik uygulanır;
ayrıca komut çalıştırmanız gerekmez. Kullanılmayan eski imajları temizlemek için:

```bash
docker image prune -f
```

---

## 8. Yedekleme ve geri yükleme

### Yedek alma

```bash
./scripts/backup.sh                 # ./backups altına
./scripts/backup.sh /mnt/yedek      # başka bir dizine
```

Her çalıştırma iki dosya üretir (tarih-saat damgalı):

- `follow-db-YYYYAAGG-SSDDss.sql.gz` — `pg_dump` çıktısı
- `follow-uploads-YYYYAAGG-SSDDss.tar.gz` — yüklenen dosyalar

`BACKUP_KEEP_DAYS` (varsayılan **30**) gününden eski yedekler otomatik silinir.

Gecelik yedek için cron:

```bash
crontab -e
```

```
30 2 * * * cd /opt/follow/follow && ./scripts/backup.sh >> /var/log/follow-backup.log 2>&1
```

> Yedekleri sunucunun kendisinde bırakmayın; başka bir makineye veya yedek diskine kopyalayın.

### Geri yükleme

```bash
./scripts/restore.sh backups/follow-db-20260904-023000.sql.gz \
                     backups/follow-uploads-20260904-023000.tar.gz
```

Betik onay ister (`evet` yazmanız gerekir), uygulamayı durdurur, veritabanını ve
dosyaları geri yükler, sonra uygulamayı yeniden başlatır. Yalnızca veritabanını geri
yüklemek için ikinci parametreyi vermeyin.

---

## 9. Log'lar

Uygulama log'ları **stdout'a tek satır JSON** olarak yazılır:

```bash
docker compose -f docker-compose.prod.yml logs -f app
```

Seviye `.env` içindeki `LOG_LEVEL` ile ayarlanır: `debug` | `info` | `warn` | `error`
(varsayılan `info`). Değiştirdikten sonra:

```bash
docker compose -f docker-compose.prod.yml up -d app
```

Docker tarafında log dosyaları servis başına 10 MB × 5 dosya ile sınırlıdır
(`docker-compose.prod.yml` içindeki `logging` bölümü), disk dolmaz.

---

## 10. Sık karşılaşılan sorunlar

**Tarayıcıda "403 Forbidden" görüyorum.**
İstemcinin IP'si `ALLOWED_NETWORKS` içinde değil. Kontrol:

```bash
docker compose -f docker-compose.prod.yml logs nginx | grep "izinli aglar"
```

VPN'e bağlı olduğunuzdan ve VPN'in verdiği IP aralığının listede olduğundan emin olun.

**"Erişim yalnızca şirket ağından yapılabilir" yazısı geliyor.**
nginx geçirdi ama uygulama katmanı reddetti. Genelde `TRUST_PROXY` yanlıştır: nginx'in
eklediği `X-Forwarded-For` başlığına güvenilmediği için compose ağının IP'si istemci
sanılır. `.env` içinde `TRUST_PROXY=172.16.0.0/12` (compose ağı) olmalıdır.

**app konteyneri sürekli yeniden başlıyor.**

```bash
docker compose -f docker-compose.prod.yml logs app | tail -50
```

En sık nedenler: `DATABASE_URL` yanlış (parola `.env`'de değişmiş ama volume eski
parolayla oluşturulmuş), `AUTH_SECRET` boş, migration hatası.

**Veritabanı parolasını değiştirdim, bağlanamıyor.**
`POSTGRES_PASSWORD` yalnızca **volume ilk oluşturulurken** uygulanır. Var olan
kurulumda parolayı veritabanının içinden değiştirin:

```bash
docker compose -f docker-compose.prod.yml exec postgres \
  psql -U follow -d follow -c "ALTER USER follow WITH PASSWORD 'yeni-parola';"
```

Sonra `.env`'i güncelleyip `docker compose -f docker-compose.prod.yml up -d app` yapın.

**E-posta gitmiyor.**
`SMTP_HOST` boşsa gönderim yapılmaz; içerik loga yazılır. Davet ve şifre sıfırlama
linklerini şu şekilde bulabilirsiniz:

```bash
docker compose -f docker-compose.prod.yml logs app | grep -i "SMTP yapılandırılmamış"
```

SMTP doluysa ve hata alıyorsanız log'daki `e-posta gönderilemedi` satırındaki mesaja bakın.

**Dosya yüklerken "413 Request Entity Too Large".**
Ek dosya sınırı 25 MB'dır. Daha büyük dosya yüklenmeye çalışılmıştır. Sınırı
değiştirmek gerekirse üç yer birlikte güncellenir: `docker/nginx/templates/*.template`
(`client_max_body_size`), `next.config.ts` (`serverActions.bodySizeLimit` ve
`experimental.proxyClientMaxBodySize`), `src/lib/attachment-types.ts`.

**Sohbet/canlı güncelleme çalışmıyor.**
WebSocket yükseltmesi engelleniyordur. Araya başka bir proxy koyduysanız
`Upgrade` ve `Connection` başlıklarını geçirdiğinden emin olun
(bkz. `docker/nginx/proxy.inc`).

**Disk doldu.**
Sırasıyla bakın: eski yedekler (`backups/`), Docker imajları (`docker image prune -a`),
yüklenen dosyalar (`docker system df -v` ile `uploads` volume boyutu).
