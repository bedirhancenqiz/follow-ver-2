# Kapasite — 200 kullanıcı

Follow tek sunucuda, tek Node sürecinde, yaklaşık **200 adlı kullanıcı** için kurulur.
Eşzamanlı kullanımın çoğu sabah ve mesai içi kısa gezintidir; hedef yaklaşık
**80 eşzamanlı oturum** ve **200 açık Socket.io bağlantısıdır**.

Uygulama internete açılmaz. Hız sınırları saldırıyı yavaşlatır; normal ofis kullanımını
kesmemelidir. Sayaçlar bellektedir (Redis yok). Süreç yeniden başlarsa sıfırlanır.

## Sunucu

| Bileşen | Gereksinim                                         |
| ------- | -------------------------------------------------- |
| İşlemci | 8 vCPU                                             |
| Bellek  | 16 GB RAM                                          |
| Disk    | 100 GB (veritabanı + 40 GB yükleme kotası + yedek) |
| İşletim | Docker Engine 24+ ve Compose v2                    |
| Ağ      | Statik iç IP, `ALLOWED_NETWORKS` şirket CIDR'i     |

Konteyner payı (`docker-compose.prod.yml`): uygulama 3 CPU / 4 GB, PostgreSQL 2 CPU / 4 GB
(`max_connections=200`, `shared_buffers=512MB`), nginx 1 CPU / 512 MB.

`TRUST_PROXY` nginx'in compose ağını göstermelidir (varsayılan `172.16.0.0/12`). Aksi halde
tüm ofis tek IP gibi görünür ve genel istek sınırı herkesi birlikte keser.

## Hız sınırları

Kaynak: `src/server/rate-limit.ts`.

| İşlem                     | Sınır          | Anahtar                 |
| ------------------------- | -------------- | ----------------------- |
| Genel HTTP                | Dakikada 600   | İstemci IP              |
| Socket.io el sıkışması    | Dakikada 120   | İstemci IP              |
| Giriş                     | 5 dakikada 5   | IP ve IP+e-posta (ayrı) |
| TOTP                      | 15 dakikada 8  | Kullanıcı + IP          |
| Şifre sıfırlama isteği    | 15 dakikada 3  | E-posta ve IP           |
| Şifre değiştirme denemesi | 15 dakikada 5  | Kullanıcı               |
| Token denemesi            | 15 dakikada 10 | IP                      |
| Davet                     | Saatte 80      | Yönetici                |
| Görev e-postası           | Saatte 20      | Kullanıcı               |
| Aynı alıcıya e-posta      | Saatte 40      | Alıcı adresi            |
| Tüm e-posta               | Saatte 4000    | Sistem                  |

`/_next/` ve sağlık kontrolü genel HTTP sayacına girmez. Giriş sınırı doğru şifrede sıfırlanır.

## Veri ve dosya

- Uygulama havuzu `DATABASE_POOL_MAX` (boşsa 25). `npx prisma dev` kullanılıyorsa **1** olmalı.
- Kişi başı yükleme 200 MB, sunucu toplamı 40 GB (`UPLOAD_TOTAL_QUOTA_MB=40960`).
- Proje panosu bir seferde en fazla 200 görev çeker. `/tasks` eşleşen görevleri filtreyle daraltır.
- Tek süreç varsayımı durur: ikinci app kopyası sayaçları ve zamanlayıcıyı paylaşmaz.
