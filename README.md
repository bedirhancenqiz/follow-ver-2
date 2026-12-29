# Follow — Ekip içi iş takip ve haberleşme

Yaklaşık 200 kişilik ekip için görev atama/takibi ve temel iletişim uygulaması. Şirket sunucusunda (on-prem)
Docker ile çalışır; yalnızca şirket ağından (LAN/VPN) erişilir, internete açılmaz.

> **Proje kökü bu klasördür (`follow/`).** Bu dosyadaki tüm komutlar `follow/` içinde
> çalıştırılır; depo kökündeyseniz önce `cd follow`.

## Teknoloji

- Next.js (App Router) + TypeScript + Tailwind
- PostgreSQL 16 + Prisma ORM
- Auth.js (next-auth v5) — e-posta/şifre, bcrypt, JWT oturum cookie'si
- @dnd-kit — kanban sürükle-bırak (tek harici UI bağımlılığı)
- Socket.io (custom Node server içinde, tek süreç, aynı port)
- Nodemailer + şirket SMTP
- Dosyalar: `/data/uploads` Docker volume (avatarlar `avatars/` altında)
- Deploy: Docker Compose (nginx + app + postgres)

## Ağ kısıtı

- `ALLOWED_NETWORKS` (virgülle ayrılmış CIDR listesi) hem nginx'e hem uygulamaya verilir.
  - nginx: açılışta `docker/nginx/30-allowed-networks.sh` bu listeden `allow … ; deny all;` üretir → diğerleri **403**.
  - Uygulama: `server.ts` içindeki IP guard her isteği aynı listeye göre kontrol eder (ikinci katman).
    `X-Forwarded-For` / `X-Real-IP` başlıklarına yalnızca istek `TRUST_PROXY` (nginx konteyneri)
    içinden geliyorsa güvenilir; aksi halde soket adresi kullanılır. (`TRUST_PROXY` CIDR listesi.)
- Yalnızca nginx portu yayınlanır (`BIND_ADDR:HTTP_PORT`). `app` ve `postgres` portları dışarıya açılmaz.

- `TRUST_PROXY=true` verilirse zincirin tamamına güvenilir ve `X-Forwarded-For`'un **ilk** adresi
  istemci kabul edilir; CIDR listesi verilirse yalnızca o ağlardan gelen isteklerde başlıklara güvenilir
  ve nginx'in eklediği **son** adres kullanılır.
- Geliştirmede (`NODE_ENV != production`) localhost her zaman izinlidir.

> Not: Next.js'in kendi `proxy` katmanı soket IP'sine erişemez. Bu yüzden gerçek IP, Next'ten önce çalışan
> custom server'da çözülüp `x-follow-client-ip` başlığıyla proxy'ye taşınır (dışarıdan gelen aynı isimli
> başlık her istekte ezilir). `src/proxy.ts` hem bu IP'yi aynı listeye göre kontrol eder (403) hem de
> oturum (cookie) kontrolü yapar.

## Sunucuda kurulum

Sanal sunucu (VPS/VM) adım adım kılavuzu: [docs/KURULUM-SANAL-SUNUCU.md](docs/KURULUM-SANAL-SUNUCU.md)

```bash
cd follow
cp .env.example .env
# POSTGRES_PASSWORD, AUTH_SECRET, APP_URL, ADMIN_*, ALLOWED_NETWORKS, BIND_ADDR, SMTP_* alanlarını doldurun
docker compose -f docker-compose.prod.yml up -d --build
```

Açılışta migration'lar otomatik uygulanır (`prisma migrate deploy`) ve `ADMIN_EMAIL` / `ADMIN_PASSWORD`
tanımlıysa ilk yönetici hesabı oluşturulur. Uygulamaya `http://<BIND_ADDR>:<HTTP_PORT>` üzerinden erişilir.

Yaklaşık 200 kullanıcı için sunucu boyutu, hız sınırları ve kotalar: [docs/KAPASITE.md](docs/KAPASITE.md).

## Yerel geliştirme

Uygulama yerelde `npm run dev` ile, PostgreSQL ise Docker'da çalışır (komutlar `follow/` içinde):

```bash
cd follow
docker compose up -d postgres      # 127.0.0.1:5432 (yalnızca loopback)
# Docker yoksa alternatif: npx prisma dev  (DATABASE_URL'i çıktıdaki adresle güncelleyin)
```

```bash
npm install
npx prisma generate
npm run db:migrate      # prisma migrate dev
npm run db:seed         # 1 yönetici (.env'deki ADMIN_*) + örnek proje GENEL
npm run dev             # tsx server.ts → http://localhost:3000
```

## Kimlik doğrulama

| Sayfa             | Ne yapar                                                                       |
| ----------------- | ------------------------------------------------------------------------------ |
| `/login`          | E-posta + şifre girişi (bcrypt, JWT cookie, 7 gün)                             |
| `/forgot`         | Şifre sıfırlama bağlantısı ister (hesap olsun olmasın aynı yanıt)              |
| `/reset/[token]`  | Tek kullanımlık token ile yeni şifre (1 saat geçerli)                          |
| `/invite/[token]` | Davetle kayıt: ad-soyad + şifre (token 72 saat, tek kullanımlık)               |
| `/admin/users`    | Yönetici: davet, kullanıcı oluşturma, rol değiştirme, pasife alma, şifre atama |
| `/profile`        | Ad, avatar (diske yükleme) ve şifre değiştirme                                 |
| `/logout`         | Oturum cookie'sini temizler (pasife alınan kullanıcı buraya yönlendirilir)     |

- Roller: `ADMIN`, `MEMBER`. Rota koruması `src/proxy.ts` (iyimser, cookie) + her sorguda `src/lib/dal.ts`.
- `requireUser()` her istekte kullanıcıyı veritabanından okur: pasife alınan hesabın açık oturumu
  bir sonraki istekte düşer (`/logout` → `/login?error=disabled`).
- Yeni kayıt olan kullanıcı hiçbir projeye üye yapılmaz.
- Şifre sıfırlama token'ları veritabanında SHA-256 özeti olarak saklanır ve tek kullanımlıktır.
- Avatarlar `UPLOAD_DIR/avatars` altına rastgele adla yazılır; `/api/avatars/<ad>` yalnızca oturum
  açmış kullanıcılara servis eder (PNG/JPEG/WEBP/GIF, en fazla 2 MB).

## Projeler ve görevler

| Rota                            | Ne yapar                                                             |
| ------------------------------- | -------------------------------------------------------------------- |
| `/projects`                     | Yalnızca **üyesi olunan** projeler; yönetici buradan yeni proje açar |
| `/projects/[id]`                | Görev listesi + filtreler, üyeler ve etiketler                       |
| `/projects/[id]?view=board`     | Kanban (4 sütun), sürükle-bırak ile durum ve sıra                    |
| `/projects/[id]/tasks/[taskId]` | Aynı ekran + görev detayının yan panelde açılması                    |

- **Yetki:** proje oluşturma `ADMIN`; üye/etiket yönetimi, arşivleme ve silme proje sahibinde (`OWNER`);
  görev ekleme/düzenleme tüm proje üyelerinde. Görevi yalnızca oluşturan kişi veya proje sahibi siler.
  Üye olmayan kullanıcı için proje **404** döner (varlığı sızmaz); her mutasyon `src/lib/dal.ts`
  üzerinden üyelik kontrolünden geçer.
- **Görev alanları:** başlık, açıklama (markdown), atanan, öncelik (LOW/MEDIUM/HIGH/URGENT),
  durum (TODO/IN_PROGRESS/IN_REVIEW/DONE/CANCELLED), bitiş tarihi, proje bazlı renkli etiketler.
  Numaralandırma proje içinde sıralıdır (`GENEL-42`).
- **Filtreler ve sıralama URL query'sinde:** `?status=&assignee=&tag=&from=&to=&sort=`
  (`assignee=me` bana atanan, `assignee=none` atanmamış; `sort` = `updated|due|priority`).
  Bağlantı paylaşılabilir, geri tuşu çalışır; aynı filtreler kanbanda da geçerlidir.
- **Kanban:** sütunlar TODO / IN_PROGRESS / IN_REVIEW / DONE (CANCELLED panoda yok). Sürükle-bırak
  kart durumunu ve `Task.position` sırasını yazar; hareket iyimser uygulanır, sunucu reddederse
  kart eski yerine döner ve hata gösterilir. Liste/kanban tercihi `follow_view` cookie'sinde saklanır.
- **Markdown** açıklamalar `src/lib/markdown.tsx` içindeki küçük alt kümeyle (başlık, liste, alıntı,
  kod, kalın/italik, bağlantı) render edilir: harici bağımlılık yok, ham HTML üretilmediği için XSS riski yok.
- Görev atandığında atanan kişiye e-posta gider (kendine atamada gönderilmez).

## Canlı güncelleme (Socket.io)

- Socket.io, Next.js ile **aynı Node sürecinde ve aynı portta** çalışır (`server.ts`), yol: `/socket.io`.
- Bağlantıda oturum cookie'si doğrulanır; pasif hesap ve oturumsuz bağlantı reddedilir.
  Kullanıcı yalnızca **üyesi olduğu** projelerin `project:{id}` odalarına alınır.
- Görev oluşturma/güncelleme/silme ve yorum ekleme/düzenleme/silme olayları o projenin odasına
  yayınlanır. Olaylar içerik taşımaz; istemci olayı alınca sunucudan taze veriyi çeker, böylece
  liste ve kanban anında güncellenir.
- Bağlantı koparsa istemci kendiliğinden yeniden bağlanır, bağlandığında kaçırılan değişiklikler
  için bir kez daha veri çeker; kopukken ekranda uyarı gösterilir.

## Proje sohbeti

- Her proje için tek kanal: `/projects/[id]/chat` (ilk ziyarette oluşturulur, DB'de `projectId` unique).
- Mesajlar markdown, `@mention` ve dosya eki destekler; ekler görev/yorum ekleriyle aynı kurallara tabidir
  (25 MB, uzantı izin listesi, `/api/files/[id]` üzerinden yetkili indirme).
- Geçmiş **sonsuz kaydırma** ile 50'şer yüklenir (imleçli sayfalama); yeni mesajlar Socket.io ile anında düşer.
- Sekme arkadayken okunmamış sayısı sayfa başlığında ve "N yeni mesaj" düğmesinde görünür.
- "Yazıyor…" göstergesi odadaki diğer kullanıcılara iletilir (kalıcı değildir).
- Bir mesajdan tek tıkla görev oluşturulur: mesaj metni başlık olur, açıklamada mesaja bağlantı kalır.
- Okunmamış mesaj sayısı proje listesinde ve proje sekmesinde rozet olarak görünür
  (kullanıcı başına `ChannelMember.lastReadAt`).

## Sağlık kontrolü

`GET /api/health` oturum gerektirmez; veritabanına `SELECT 1` atar, başarılıysa 200 `{status:"ok"}`, değilse 503 döner.

## Komutlar

Tümü `follow/` içinde çalıştırılır.

| Komut                               | Açıklama                              |
| ----------------------------------- | ------------------------------------- |
| `npm run dev`                       | Custom server + Socket.io (tsx watch) |
| `npm run build`                     | `prisma generate` + `next build`      |
| `npm start`                         | Production (custom server)            |
| `npm run typecheck`                 | `tsc --noEmit`                        |
| `npm run db:migrate -- --name <ad>` | Şema değişikliği için yeni migration  |
| `npm run db:deploy`                 | Bekleyen migration'ları uygula        |

Oluşan `prisma/migrations/*` klasörleri sürüme dahil edilir. Prod'a asla `db push` ile çıkılmaz.

## Özellik durumu

| Adım                                                                                               | Durum                    |
| -------------------------------------------------------------------------------------------------- | ------------------------ |
| Altyapı: auth, IP guard (server + proxy), Docker, health, seed                                     | ✅                       |
| 1. Kullanıcı yönetimi: davet (72 saat), doğrudan oluşturma, rol, aktif/pasif, yönetici şifre atama | ✅ `/admin/users`        |
| 1b. Şifre sıfırlama (token) ve profil (ad, avatar, şifre)                                          | ✅ `/forgot`, `/profile` |
| 2. Proje + üyeler + etiketler                                                                      | ⏳                       |
| 3. Görevler (CRUD, atama + atama e-postası, kanban)                                                | ⏳                       |
| 4. Yorum + ek dosya                                                                                | ⏳                       |
| 5. Aktivite + bildirim                                                                             | ⏳                       |
| 6. Socket.io realtime                                                                              | ⏳                       |
| 7. Kanal mesajlaşma                                                                                | ⏳                       |
| 8. E-posta bildirimleri                                                                            | ⏳                       |

E-posta: `SMTP_HOST` boşsa mesajlar gönderilmez, içerikleri sunucu loguna yazılır; davet bağlantısı yönetici
ekranında da görünür, elle iletilebilir.

## Dizin yapısı

```
server.ts                 custom HTTP server (IP guard + Next handler)
src/server/               IP/CIDR yardımcıları, IP guard
src/proxy.ts              Auth.js oturum kontrolü (cookie tabanlı, DB'ye gitmez)
src/lib/auth.ts           Auth.js + Credentials provider (Prisma, bcrypt)
src/lib/auth.config.ts    DB bağımsız Auth.js ayarları (proxy bunu kullanır)
src/lib/dal.ts            requireUser / requireAdmin — her server sorgusu buradan geçer
src/lib/prisma.ts         Prisma Client (pg adaptörü, tek örnek)
src/app/(auth)/           login, invite/[token], forgot, reset/[token] (oturumsuz sayfalar)
src/app/(app)/            Oturum gerektiren sayfalar (layout içinde requireUser); admin/users, profile
src/app/logout/           Oturum cookie'sini temizleyen route handler
src/app/api/health        DB sağlık kontrolü
src/app/api/avatars/      Yüklenen avatarları servis eden route handler (oturum gerektirir)
src/lib/uploads.ts        Yerel disk yüklemeleri (UPLOAD_DIR/avatars)
src/lib/markdown.tsx      Görev açıklamaları için küçük markdown render'ı
src/lib/task-filters.ts   URL query <-> filtre/sıralama dönüşümü + Prisma where/orderBy
src/lib/view-preference.ts Liste/kanban tercihi (cookie) ve kanban sütunları
src/server/queries/       Sayfaların okuma sorguları (proje panosu, görev)
src/components/projects/  Proje ekranı: liste, kanban, yan panel, üye/etiket kartları
src/server/actions/       Server action'lar (users, invitation, password-reset, profile)
src/lib/mail/             Nodemailer transport + Türkçe şablonlar
src/lib/validation/       zod şemaları
src/components/ui|admin   Arayüz bileşenleri
prisma/                   şema, migration'lar, seed
docker/                   Dockerfile yardımcıları: nginx conf + entrypoint
```
