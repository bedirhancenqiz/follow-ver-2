# Follow — BT Teslim Notu

Bu not, Follow uygulamasını şirket sunucusuna kuracak BT ekibi içindir. Tek sayfada neyin
kurulacağını, sizden hangi bilgilerin beklendiğini ve kurulumun nasıl doğrulanacağını özetler.
Adım adım kurulum [KURULUM.md](KURULUM.md) içindedir.

## 1. Ne kuruluyor

Follow, yaklaşık 200 kişilik ekibin görev takibi ve ekip içi yazışması için kullanacağı bir web
uygulamasıdır. Kullanıcılar tarayıcıdan erişir; istemciye kurulum yoktur.

- **Yalnızca şirket ağından (LAN/VPN) erişilir, internete açılmaz.**
- Tek sunucuda Docker Compose ile çalışır; üç konteyner vardır:

| Konteyner  | Görev                                    | Dışarıya açık port                   |
| ---------- | ---------------------------------------- | ------------------------------------ |
| `nginx`    | Ters vekil, IP kısıtı, HTTPS             | 80 ve 443, yalnızca iç ağ arayüzünde |
| `app`      | Uygulama (Node.js; web + anlık bildirim) | Yok                                  |
| `postgres` | Veritabanı (PostgreSQL 16)               | Yok                                  |

- Kalıcı veri iki Docker volume'ünde durur: veritabanı ve kullanıcıların yüklediği dosyalar.
- Çalışırken internete ihtiyaç duymaz. Harici servis, CDN veya telemetri yoktur.

## 2. Sunucu gereksinimi

| Bileşen | En az                                           |
| ------- | ----------------------------------------------- |
| İşlemci | 8 CPU                                           |
| Bellek  | 16 GB RAM                                       |
| Disk    | 100 GB (veritabanı + yüklenen dosyalar + yedek) |
| İşletim | Docker çalıştıran herhangi bir Linux            |
| Docker  | Docker Engine 24+ ve Docker Compose v2          |

**İmaj derlemesi sırasında** (yalnızca kurulum ve güncellemede) npm ve Docker Hub erişimi
gerekir. Sunucunun internete çıkışı yoksa imaj başka bir makinede derlenip dosya olarak taşınır;
komutlar KURULUM.md bölüm 1'dedir.

## 3. Kurulumdan önce netleştirilecekler

Aşağıdaki değerler `.env` dosyasına yazılır. Tablodaki her satır BT'nin vereceği bir karardır.

| Konu                  | `.env` alanı                                                        | Açıklama                                                                                 |
| --------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Erişim adresi         | `APP_URL`                                                           | Kullanıcıların yazacağı adres, ör. `https://follow.sirket.local`. İç DNS kaydı açılmalı. |
| Sunucunun iç ağ IP'si | `BIND_ADDR`                                                         | nginx yalnızca bu arayüzü dinler. `0.0.0.0` yazılmaz.                                    |
| İzinli ağlar          | `ALLOWED_NETWORKS`                                                  | LAN ve VPN aralıkları, ör. `10.0.0.0/8,192.168.0.0/16`. Dışındaki her IP 403 alır.       |
| HTTPS                 | `ENABLE_HTTPS`, sertifika dosyaları                                 | Kurumsal sertifika varsa o kullanılır; yoksa betik kendinden imzalı üretir.              |
| E-posta (SMTP)        | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Şirket posta sunucusu. Sunucudan bu adrese çıkış izni gerekir.                           |
| E-posta alıcı kısıtı  | `MAIL_ALLOWED_DOMAINS`                                              | İsteğe bağlı. Doldurulursa görevler yalnızca bu alan adlarına e-postalanabilir.          |
| İlk yönetici          | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`                       | İlk açılışta oluşturulur; parola ilk girişte değiştirilmelidir.                          |
| Yedek hedefi          | `BACKUP_KEEP_DAYS`, cron                                            | Yedeklerin kopyalanacağı ayrı makine veya disk.                                          |

Kurulum sırasında üretilecek gizli değerler (kimseyle paylaşılmaz, yalnızca sunucudaki `.env`
dosyasında durur): `AUTH_SECRET` ve `POSTGRES_PASSWORD`. Üretme komutları KURULUM.md bölüm 3'tedir.

**E-posta notu:** `SMTP_HOST` boş bırakılırsa uygulama yine çalışır, yalnızca e-posta
gönderilmez. Bu durumda davet ve şifre sıfırlama bağlantıları uygulama günlüğünden alınır.

## 4. Kurulum özeti

Ayrıntı ve açıklamalar için KURULUM.md'yi izleyin; sıra şöyledir:

```bash
sudo mkdir -p /opt/follow && sudo chown "$USER" /opt/follow
tar -xzf follow-teslim-<tarih>.tar.gz -C /opt/follow
cd /opt/follow/follow
cp .env.example .env          # bölüm 3'teki değerleri doldurun
docker compose -f docker-compose.prod.yml up -d --build
```

İlk açılışta veritabanı şeması kendiliğinden kurulur ve ilk yönetici hesabı oluşturulur.

## 5. Kurulum doğrulaması

Kurulum, aşağıdakilerin hepsi sağlandığında tamamdır:

1. `docker compose -f docker-compose.prod.yml ps` çıktısında üç servis de `healthy`.
2. İzinli ağdaki bir bilgisayardan `APP_URL` açılıyor ve yönetici hesabıyla giriş yapılabiliyor.
3. İzinli ağ dışındaki bir IP'den aynı adres **403** dönüyor.
4. Sunucunun 5432 (veritabanı) ve 3000 (uygulama) portlarına dışarıdan erişilemiyor.
5. SMTP dolduysa: Kullanıcılar sayfasından gönderilen davet e-postası alıcıya ulaşıyor.
6. `./scripts/backup.sh` iki dosya üretiyor (veritabanı dökümü ve yüklenen dosyalar).

Ağ kısıtını ve güvenlik başlıklarını otomatik sınayan betik: `./scripts/test-network.sh`.

## 6. İşletim

| İş            | Nasıl                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Yedek         | `./scripts/backup.sh` (gecelik cron önerilir; yedekler başka makineye kopyalanmalı)             |
| Geri yükleme  | `./scripts/restore.sh <db-yedeği> [dosya-yedeği]`                                               |
| Güncelleme    | Önce yedek, sonra yeni paketi açıp `up -d --build`; şema değişiklikleri kendiliğinden uygulanır |
| Günlükler     | `docker compose -f docker-compose.prod.yml logs -f app` (tek satır JSON)                        |
| Sorun giderme | KURULUM.md bölüm 10                                                                             |

Güncellemede sunucudaki `.env` dosyası ve `docker/nginx/certs/` klasörü korunmalıdır; paket
bunları içermez ve üzerine yazmaz.

## 7. Güvenlik özeti

- Erişim üç katmanda sınırlanır: nginx, uygulama sunucusu ve uygulama içi kontrol aynı izinli
  ağ listesini uygular.
- Üretimde `ALLOWED_NETWORKS` veya `AUTH_SECRET` boşsa uygulama başlamayı reddeder.
- Parolalar bcrypt özetiyle saklanır; giriş, davet ve şifre sıfırlama uçlarında hız sınırı vardır.
- Yüklenen dosyalarda uzantı izin listesi ve içerik imzası denetimi uygulanır; en fazla 25 MB.
- Ayrıntılı denetim listesi: [GUVENLIK.md](GUVENLIK.md). Yetki kuralları:
  [YETKI-MATRISI.md](YETKI-MATRISI.md).

## 8. Bilinen sınırlar

- Docker imajı geliştirme makinesinde **derlenmedi** (makinede Docker yoktu). Bunun yerine
  Dockerfile'ın adımları elle izlendi: teslim paketi boş bir klasöre açıldı, temiz ortamda
  `npm ci` + üretim derlemesi yapıldı, imajdaki dosya düzeni kuruldu ve açılış betiği
  (`docker-entrypoint.sh`) üretim kipinde çalıştırıldı. Şema kurulumu, ilk yönetici oluşturma,
  sağlık ucu, giriş sayfası ve anlık bağlantı ucu yanıt verdi. Sınanmayan kısım Alpine Linux
  imajının kendisi ve nginx katmanıdır; sorun çıkarsa `docker compose ... logs app` çıktısını
  geliştiriciye iletin.
- `./scripts/test-network.sh` ve tarayıcı uçtan uca testleri Docker gerektirdiği için koşulmadı.
- Uygulama tek süreç olarak tasarlanmıştır; birden fazla `app` kopyası çalıştırılmaz.
