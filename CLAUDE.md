# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Proje: Follow — Ekip içi iş takip ve haberleşme uygulaması

## Çalışma dizini

**Proje kökü bu klasördür (`follow/`). Tüm komutlar burada çalıştırılır** — `npm`, `npx prisma`,
`docker compose`, `git` dahil. Depo kökünden başlıyorsanız önce `cd follow`. Dokümanlardaki
(README.md dahil) tüm komut örnekleri bu dizinde çalıştırılmış varsayılır; `package.json`,
`docker-compose.yml`, `prisma/`, `src/`, `.env` hep buradadır.

## Bağlam

10 kişilik bir ekip, görev atama ve takibi. Ekibin ortak bir haberleşme aracı yok; bu uygulama
hem görev takibi hem de temel iletişim aracı olacak. Şirket sunucusunda (on-prem)
Docker ile çalışacak. Uygulamaya SADECE şirket ağından (LAN/VPN) erişilebilir;
internete açılmaz. İnternete çıkış varsayılmaz; harici SaaS kullanılmaz.

## Teknoloji (değiştirme)

- Next.js 16 (App Router) + TypeScript + Tailwind 4
- PostgreSQL 16 + Prisma 7 (pg adaptörü; client `src/generated/prisma` altına üretilir)
- Auth.js (next-auth v5), Credentials provider, bcrypt ile şifre, JWT oturum
- Realtime: Socket.io (Next.js custom server içinde, tek Node süreci)
- Dosyalar: Docker volume'a bağlı yerel disk (`UPLOAD_DIR`, varsayılan /data/uploads), dış CDN yok
- E-posta: Nodemailer + şirket SMTP sunucusu. Bildirimlerin yanı sıra
  görevler e-posta olarak da iletilebilir (atama e-postası ve manuel gönderim)
- Kanban sürükle-bırak: @dnd-kit (tek harici UI bağımlılığı)
- Deploy: Docker Compose (app + postgres), önünde nginx reverse proxy

## Komutlar (hepsi `follow/` içinde)

| Komut                                                         | Açıklama                                         |
| ------------------------------------------------------------- | ------------------------------------------------ |
| `npm run dev`                                                 | Custom server ile geliştirme (localhost:3000)    |
| `npm run build`                                               | `prisma generate` + `next build`                 |
| `npm start`                                                   | Production (custom server)                       |
| `npm run db:migrate`                                          | Şema değişikliğinden sonra yeni migration        |
| `npm run db:deploy`                                           | Bekleyen migration'ları uygula                   |
| `npm run db:seed`                                             | İlk yönetici (.env'deki ADMIN\_\*) + örnek proje |
| `npm run db:studio`                                           | Prisma Studio                                    |
| `npm run typecheck` / `npm run lint` / `npm run format:check` | Teslimden önce üçü de çalıştırılır               |

Yerel PostgreSQL: `docker compose up -d postgres` (127.0.0.1:5432).

**Testler:**

| Komut                                                         | Kapsam                                                                                                      |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run test`                                                | Vitest. Birim testleri DB'siz koşar; **yetki testleri `TEST_DATABASE_URL` yoksa atlanır**                   |
| `TEST_DATABASE_URL=postgresql://.../follow_test npm run test` | Yetki matrisi testleri de koşar (şemayı sıfırlar; DB adında "test" geçmesi zorunlu)                         |
| `npm run test:e2e`                                            | Playwright. Çalışan uygulama + `docker compose -f docker-compose.test.yml up -d` (postgres + mailpit) ister |
| `./scripts/test-network.sh`                                   | nginx ve uygulama IP kısıtı, güvenlik header'ları (Docker ister)                                            |
| `npx tsx scripts/seed-perf.ts`                                | 10k görev seed + sorgu süreleri                                                                             |

- Tek test: `npx vitest run tests/unit/ip-guard.test.ts` (ada göre: `-t "<test adı>"`),
  `npx playwright test e2e/03-task-kanban.spec.ts`. İzleme modu: `npm run test:watch`.
- Test DB'si bir kez oluşturulur:
  `docker compose exec -T postgres psql -U follow -c 'CREATE DATABASE follow_test'`.
  `tests/setup/global-setup.ts` her koşuda `prisma migrate reset` yapar; dosyalar sıralı koşar
  (`fileParallelism: false`, fixture'lar aynı DB'yi paylaşır). Prisma 7 `migrate reset`'i bir AI
  ajanı çalıştırınca kullanıcının açık onayını ister (`PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION`);
  yetki testlerini koşmadan önce kullanıcıya sorun. `--skip-seed` Prisma 7'de yok (reset seed çalıştırmaz).
- E2E sırası: test yığını → `npm run db:deploy && npm run db:seed` → `npm run dev` →
  `npm run test:e2e` (`E2E_BASE_URL` ile başka kuruluma yöneltilebilir). Henüz yazılmamış
  özelliklerin testleri `test.fixme` olarak bekler (örn. 8B, `e2e/06-task-email.spec.ts`).

## Mimari

**İstek yolu:** nginx → `server.ts` → `src/proxy.ts` → sayfa/route handler → `src/lib/dal.ts` → Prisma.

- `server.ts` (custom HTTP server): IP guard. Gerçek istemci IP'sini çözer, izinli değilse 403
  döner, izinliyse IP'yi `x-follow-client-ip` başlığına yazıp (dışarıdan gelen aynı başlık ezilir)
  Next'e devreder. Socket.io da bu sunucuya (aynı porta) bağlanır.
- `src/proxy.ts` (Next.js 16'da middleware'in adı **proxy**): aynı IP listesini ikinci kez kontrol
  eder (403) ve Auth.js ile **iyimser** oturum kontrolü yapar (yalnızca cookie okur, DB'ye gitmez).
- `src/lib/dal.ts`: gerçek yetki katmanı. `requireUser()` her istekte kullanıcıyı DB'den okur
  (pasife alınan hesabın açık oturumu bir sonraki istekte düşer), `requireAdmin()` admin sayfaları
  içindir, `requireProjectMember()` sayfalar için `notFound()` atar,
  `assertProjectMember/Owner/Writable()` server action'lar için `AccessError` fırlatır ve action
  bunu kullanıcıya mesaj olarak döner. Hepsi `getProjectAccess()` üzerinden gider; o da React
  `cache()` ile sarılıdır, yani aynı istekte tekrar tekrar çağrılması ek sorgu üretmez.
  **Her sorgu ve her mutasyon buradan geçer.**

**Katmanlar:**

- `src/server/actions/*` — tüm mutasyonlar (server action). Girdi `src/lib/validation/*` içindeki
  zod şemalarıyla doğrulanır, sonuç `{ ok/error/message }` state'i olarak forma döner.
- `src/server/queries/*` — sayfaların okuma sorguları (proje panosu, görev detayı).
- `src/lib/*` — saf yardımcılar: filtre/sıralama (`task-filters.ts`), tarih/boyut (`format.ts`),
  etiket metinleri (`labels.ts`), markdown+mention render (`markdown.tsx`), mention biçimi
  (`mentions.ts`), liste/kanban tercihi (`view-preference.ts`).
- `src/components/projects/*` — proje ekranı. `project-view.tsx` hem `/projects/[id]` hem
  `/projects/[id]/tasks/[taskId]` tarafından kullanılır; ikincisinde sağdaki yan panel dolar.

**Realtime (Socket.io):** `src/server/realtime.ts` sunucuyu kurar; el sıkışmadaki oturum
cookie'si `getToken` ile çözülür, kullanıcı DB'den doğrulanır ve **yalnızca üyesi olduğu**
projelerin `project:{id}` odalarına alınır. Mutasyonlar `emitToProject(projectId, event, payload)`
ile olay yayınlar; olaylar veri taşımaz (id + actorId), istemci `useProjectSocket` içinde
`router.refresh()` çağırıp taze RSC verisini çeker. Liste ve kanban böylece anında güncellenir;
bağlantı koparsa socket.io yeniden bağlanır ve bağlanınca bir kez daha refresh edilir.

**Sohbet:** proje başına tek kanal (`Channel.projectId` DB'de unique), ilk ziyarette oluşturulur.
Mesajlar imleçli sayfalama ile 50'şer yüklenir (`src/server/queries/chat.ts`), yeni mesaj
`message:created` olayıyla duyurulur ve istemci yalnızca eksik mesajları çeker. Okunmamışlık
kullanıcı başına `ChannelMember.lastReadAt` ile tutulur; rozet proje listesinde ve proje
sekmesinde görünür. "Yazıyor..." bilgisi kalıcı değildir, yalnızca odaya iletilir.

**Durum nerede tutulur:** görev filtreleri ve sıralama **URL query'sinde**; liste/kanban tercihi
`follow_view` **cookie'sinde** (sunucu ilk render'da doğru görünümü basar, `?view=` önceliklidir).

**Dosyalar:** yüklemeler `UPLOAD_DIR` altında (`avatars/`, `attachments/`), disk adı UUID, orijinal
ad DB'de. Servis eden route handler'lar yetkiyi kendileri kontrol eder: `/api/avatars/[file]`
(oturum) ve `/api/files/[id]` (dosyanın bağlı olduğu projenin üyeliği; üye değilse 404).

## Ağ kısıtı

- nginx yalnızca şirket IP bloklarına izin verir (ALLOWED_NETWORKS env'i,
  örn. 10.0.0.0/8,192.168.0.0/16), diğerleri 403
- Uygulama da aynı listeyi iki katmanda kontrol eder (`server.ts` + `src/proxy.ts`)
- `TRUST_PROXY` CIDR listesiyse X-Forwarded-For / X-Real-IP yalnızca o ağlardan
  (yani nginx'ten) gelen isteklerde dikkate alınır ve nginx'in eklediği **son** adres kullanılır;
  `TRUST_PROXY=true` ise zincirin tamamına güvenilip **ilk** adres kullanılır.
  Geliştirmede (NODE_ENV != production) localhost her zaman izinlidir
- Sunucu portları dışarıya açılmaz; yalnızca nginx 80/443 iç ağa bakar

## Kurallar

- Türkçe arayüz, İngilizce kod/değişken adı
- Her özellik çalışır halde, küçük adımlarla teslim edilir
- Bir adımı bitirmeden sonrakine geçme; bitince kısa özet ver
- Prisma migration'ları sürüme dahil et, asla `db push` ile prod'a çıkma
- Tüm veri erişimi server tarafında, yetki kontrolü her sorguda (src/lib/dal.ts)
- Gizli bilgiler sadece .env'de; .env.example güncel tutulur
- Kütüphane eklemeden önce neden gerektiğini söyle
- Bitirmeden önce `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`
- Yetki kuralı değiştirirsen `docs/YETKI-MATRISI.md` ve `tests/authz/` birlikte güncellenir
- Log'lar `src/lib/log.ts` üzerinden (stdout'a tek satır JSON, seviye `LOG_LEVEL`);
  sunucu tarafında doğrudan `console.*` kullanma

## Ürün kararları

- TaskStatus.CANCELLED kanbanda sütun değildir; iptal edilenler panoda görünmez
- Channel.isDirect alanı var, DM ekranı v1'de yok
- Attachment: taskId / commentId / messageId alanlarından tam biri dolu (DB check constraint)
- ActivityLog.action sabit listeden gelir (Prisma enum ActivityAction)
- Görev atandığında atanan kişiye e-posta gider (kendine atamada gönderilmez)
- Roller ADMIN / MEMBER. Davet 72 saat ve tek kullanımlık; şifre sıfırlama token'ı 1 saat,
  tek kullanımlık ve veritabanında SHA-256 özeti olarak saklanır
- Yeni kayıt olan kullanıcı hiçbir projeye üye yapılmaz; kullanıcı yalnızca üyesi olduğu
  projeleri görür (üye olmayana 404). Proje oluşturma ADMIN'de; üye/etiket yönetimi, arşivleme
  ve proje silme OWNER'da; görev ekleme/düzenleme tüm üyelerde; görevi oluşturan veya OWNER siler
- Görev filtreleri ve sıralama URL query'sinde; liste/kanban tercihi `follow_view` cookie'sinde
- Kanban sütun sırası `Task.position` alanındadır; sürükle-bırak iyimser, hata olursa geri alınır
- Yorumu yalnızca sahibi veya ADMIN düzenler/siler; ek dosyayı yükleyen, yorum sahibi,
  proje sahibi veya ADMIN siler. Arşivlenmiş projede hiçbir yazma işlemi yapılamaz
- Mention metinde `@[Ad Soyad](userId)` olarak saklanır, render'da kişi filtresine bağlantı olur;
  etiketlenen (ve projeye üye olan) kişiye `Notification` kaydı yazılır. Yorum, sohbet mesajı
  ve görev açıklamasında çalışır; görev düzenlemesinde yalnızca yeni eklenen kişi bildirim alır
- **@isim ile atama:** görev oluşturulurken "Atanan" boşsa açıklamada ilk etiketlenen aktif üye
  atanır (`firstMentionedMember`, `src/server/tasks.ts`); açık seçim her zaman önceliklidir.
  Sohbette "@Ali raporu hazırla" mesajından görev oluşturulunca Ali atanır, baştaki mention
  başlığa taşınmaz. Atanan kişi atama bildirimi + e-postası alır, ayrıca mention bildirimi almaz.
  Yetki değişmedi: atamayı her üye yapabilir, yabancı etiketlense de atanmaz
- Aktivite yazmanın tek girişi `logActivity()` (`src/server/activity.ts`): kayıt tutmak asıl
  işlemi bloklamaz, hata log'a düşer ve mutasyon başarısız olmaz. Eski/yeni değer `ActivityLog.meta`
  içinde (`{ field, from, to, subject }`), böylece yeni alan için migration gerekmez. Görev
  silmede `taskId` verilmez (cascade ile kayıt da silinirdi), referans `meta.subject`'te kalır
- Bildirim yazmanın tek girişi `createNotifications()` (`src/server/notifications.ts`): kendi
  işleminin bildirimini yazmaz (`actorId` ayıklanır), pasif kullanıcıya yazmaz, sonra alıcıların
  `user:{id}` odasına `notification:created` yayınlar. Olay içerik taşımaz, istemci zil verisini
  yeniden çeker
- Ek dosyalar: en fazla 25 MB, uzantı izin listesi `src/lib/attachment-types.ts` içinde
  (SVG/HTML gibi script çalıştırabilen türler listede yok); içerik türü daima bu tablodan verilir,
  tarayıcının bildirdiği mimeType'a güvenilmez
- Sohbette mesaj düzenleme/silme v1'de yok (şemada `editedAt`/`deletedAt` alanları hazır)
- Mesajdan görev oluşturulduğunda metin başlık olur (markdown işaretleri temizlenir),
  açıklamada mesaja `#m-<id>` bağlantısı kalır
- Realtime olayları içerik taşımaz: istemci olayı alınca sunucudan yeniden çeker (yetki tek yerde kalır).
  Kendi yaptığı işlemin olayını istemci yok sayar (`actorId`), çünkü onu zaten revalidatePath getirir
- Pasife alınan kullanıcının açık oturumu bir sonraki istekte düşer
  (dal.ts kullanıcıyı her istekte DB'den okur → /logout → /login?error=disabled)

## Bilinmesi gereken tuzaklar

- **React 19 form'u aksiyondan sonra sıfırlar.** Doğrulama hatasında kullanıcının yazdığı kaybolmasın
  diye action'lar `stamp` (her yanıtta değişir) + ham değerleri döner; formlar alanları
  `key={state.stamp}` ile yeniden kurar (`task-form.tsx`, `comment-form.tsx`).
- **ESLint React Compiler kuralları hata veriyor:** effect içinde `setState` çağırma (prop
  değişimini render sırasında karşılaştır — bkz. `task-board.tsx`), bileşen gövdesinde
  `document.cookie` gibi dış değerlere yazma (modül seviyesindeki yardımcıya taşı — bkz.
  `view-toggle.tsx`).
- **İstemci bileşenleri `src/lib/uploads.ts` import etmemeli** (node:fs çeker, Turbopack build'i
  kırılır). Uzantı/boyut sabitleri için `src/lib/attachment-types.ts` kullanılır.
- `next.config.ts`: ek dosyalar için hem `serverActions.bodySizeLimit` hem
  `experimental.proxyClientMaxBodySize` 26 MB'a çekilidir (proxy istek gövdesini tamponlar).
- `UPLOAD_DIR` yolu `path.resolve(/* turbopackIgnore: true */ ...)` ile çözülür; aksi halde
  Turbopack tüm projeyi izlemeye alır.
- Prisma client `src/generated/prisma` altındadır (`@/generated/prisma/client`), `@prisma/client`
  paketinden import edilmez. JWT tipleri `@auth/core/jwt` modülü augment edilerek genişletilir
  (`src/types/next-auth.d.ts`).
- **Socket.io sunucusu `globalThis` üzerinde tutulur** (`src/server/realtime.ts`): custom server
  (tsx) ile Next'in kendi paketi ayrı modül örnekleri oluşturur; server action'lardaki
  `emitToProject` aynı örneği ancak böyle bulur. Aynı sebeple Prisma client de globalThis'te.
- Socket.io kendi isteklerini (`/socket.io/*`) Next'ten önce yakalar, bu yüzden `server.ts`'teki
  IP guard çalışmaz; aynı kontrol `allowRequest` içinde tekrarlanır.
- **`sendMail()` asla fırlatmaz**, `{ sent, reason }` döner: `SMTP_HOST` tanımsızsa e-postayı
  konsola basar. Yani geliştirmede SMTP'siz çalışılır ve **davet / şifre sıfırlama linki
  `npm run dev` çıktısından alınır**. Mutasyonlar e-posta hatasında başarısız olmaz.
- **Yeni görev `src/server/tasks.ts` içindeki `createTaskWithNextNumber()` ile açılır**, doğrudan
  `prisma.task.create` ile değil: görev numarası proje içinde sıralıdır
  (`@@unique([projectId, number])`) ve iki kişi aynı anda görev açarsa P2002 alınıp 3 kez yeniden
  denenir. Aynı fonksiyon kanban `position`'ını da sütunun sonuna yerleştirir.
- `npm run dev` artık `tsx watch`: `server.ts` ve import ettiği sunucu modülleri değişince süreç
  yeniden başlar (uygulama kodunu Next kendi HMR'ı ile günceller).
- `.env` Next dışı girişlerde (server.ts, prisma/seed.ts, prisma.config.ts) `src/lib/env.ts` ile
  yüklenir; Prisma 7 otomatik yüklemez.
- **Üretim imajı `output: "standalone"` kullanır ve bu custom server ile çatışır.** Next dosya
  izlemesini KENDİ sunucusu için yapar; `server.ts` (tsx, CJS çözümlemesi) ve açılıştaki
  `prisma migrate deploy` farklı bir kapanış ister. Bu yüzden `next.config.ts` içindeki
  `outputFileTracingIncludes` listesi paketleri **bütün halinde** ekler; liste
  `node scripts/trace-closure.mjs` ile üretilir (`--check` ile doğrulanır). Bağımlılık
  ekleyip çıkardıktan sonra bu betiği çalıştırın, yoksa imaj açılışta
  "Cannot find module ..." ile patlar.
- **Üretimde `next.config.ts` çalışma zamanında OKUNMAZ:** standalone'a izlenen `next` paketi
  TS config yükleyicisini içermez. `server.ts`, Next'in kendi standalone sunucusu gibi
  `.next/required-server-files.json` içindeki çözülmüş config'i
  `__NEXT_PRIVATE_STANDALONE_CONFIG` ortam değişkenine koyar.
- `@prisma/studio-core` ve `@prisma/dev` "yalnızca geliştirme" gibi görünür ama prisma CLI
  bunları açılışta koşulsuz require eder; kapanıştan çıkarılırsa `migrate deploy` patlar.
- **`@auth/core` doğrudan bağımlılıktır ve `next-auth`'un sürümüne sabitlenmiştir**
  (`0.41.3`). `src/server/realtime.ts` onu import eder; eskiden npm hoisting'ine
  güveniyordu ve bağımlılık ağacı değişince derleme kırıldı. Sürümü next-auth ile
  birlikte güncelleyin.
- **nginx şablonlarında yorum içinde bile `${DEGISKEN}` yazmayın**; envsubst onu da değiştirir
  ve üretilen config bozulur (`docker/nginx/templates/*.template`).

## Dizin haritası

```
server.ts                  custom HTTP server (IP guard + Next handler + Socket.io)
src/proxy.ts               Next proxy: IP kontrolü (403) + iyimser oturum kontrolü
src/server/                IP/CIDR yardımcıları, IP guard, ek dosya kaydetme
src/server/tasks.ts        createTaskWithNextNumber (sıralı görev no + kanban position)
src/server/notifications.ts createNotifications + atama/mention/durum tetikleyicileri
src/server/activity.ts     logActivity + fieldChange (aktivite kaydının tek girişi)
src/server/due-reminders.ts Vade hatırlatma turu (yarın biten / gecikmiş, idempotent)
src/server/notification-preferences.ts getPreferences (lazy varsayılan) + queueEmail (tek e-posta girişi)
src/server/notification-digest.ts runDailyDigest (gunluk ozet turu, idempotent)
src/server/scheduler.ts    Uygulama içi zamanlayıcı (server.ts başlatır, tek süreç)
src/lib/activity.ts        ActivityMeta, eylem etiketleri, tek satırlık Türkçe özet
src/server/queries/activity.ts  Görev geçmişi, proje aktivitesi, dashboard son aktiviteler
src/server/queries/dashboard.ts Bana atanan/gecikmiş/vadesi yakın, kişi başı yük, proje raporu
src/server/queries/notifications.ts Zil verisi (son 20 + okunmamış sayısı)
src/components/layout/    Üst çubuk parçaları (bildirim zili)
src/server/actions/        Server action'lar: users, invitation, password-reset, profile,
                           projects, tasks, comments, chat (+ ekler)
src/server/queries/        Sayfaların okuma sorguları
src/lib/prisma.ts          Tek Prisma client (globalThis'te paylaşılır, pg adaptörü)
src/lib/mail/              sendMail (hata fırlatmaz) + e-posta şablonları
src/lib/auth.ts            Auth.js + Credentials provider (Prisma, bcrypt)
src/lib/auth.config.ts     DB bağımsız Auth.js ayarları (proxy bunu kullanır)
src/lib/dal.ts             requireUser / requireProjectMember / assert* — yetki katmanı
src/lib/uploads.ts         Disk işlemleri (avatars, attachments) — yalnız sunucu
src/lib/attachment-types.ts Uzantı/boyut sabitleri — istemci de import edebilir
src/lib/markdown.tsx       Küçük markdown + mention render'ı (bağımlılıksız, ham HTML üretmez)
src/lib/task-filters.ts    URL query <-> filtre/sıralama; Prisma where/orderBy
src/lib/view-preference.ts Liste/kanban tercihi (cookie) + kanban sütunları
src/lib/realtime.ts        Socket.io olay adları ve oda ismi (istemci + sunucu ortak)
src/server/realtime.ts     Socket.io sunucusu: cookie doğrulama, proje odaları, emitToProject
src/hooks/                 useProjectSocket (router.refresh) + useChatSocket (mesaj/yazıyor)
src/lib/socket-client.ts   Sekme başına tek socket.io bağlantısı
src/server/queries/chat.ts Kanal, imleçli mesaj sayfalama, okunmamış sayıları
src/components/chat/       Sohbet ekranı (mesaj listesi, besteci, görev oluştur)
src/lib/validation/        zod şemaları (users, projects, tasks, comments, chat)
src/app/(auth)/            login, invite/[token], forgot, reset/[token]
src/app/(app)/             Oturum gerektiren sayfalar: / (dashboard), admin/users,
                           admin/reports, notifications, profile, projects,
                           projects/[id]/{chat,activity}, projects/[id]/tasks/[taskId]
src/app/api/               auth, health, avatars/[file], files/[id]
src/components/projects/   Proje ekranı: liste, kanban, yan panel, yorumlar, üye/etiket kartları
prisma/                    şema, migration'lar, seed
docker/                    entrypoint + nginx (templates/, proxy.inc, 10-follow-config.envsh)
docker-compose.prod.yml    Üretim yığını (app + postgres + nginx, port yayınlamaz)
scripts/trace-closure.mjs  outputFileTracingIncludes listesini üretir (--check ile doğrular)
scripts/backup.sh          pg_dump + uploads tar'ı, tarihli, BACKUP_KEEP_DAYS gün saklar
scripts/restore.sh         Yedekten geri yükleme (onay ister, app'i durdurur)
docs/KURULUM.md            Sunucuya kurulum (Türkçe)
docs/YETKI-MATRISI.md      Rol × kaynak × işlem matrisi (tests/authz/ ile eşleşir)
docs/GUVENLIK.md           Güvenlik kontrol listesi ve denetim sonucu
src/server/rate-limit.ts   Bellek içi kayan pencere (giriş, davet, sıfırlama, token)
src/server/file-signature.ts Magic bytes doğrulaması (uzantı tek başına yetmez)
tests/                     Vitest: unit/ (DB'siz) + authz/ (TEST_DATABASE_URL ister)
e2e/                       Playwright: 6 kritik akış (Mailpit ile e-posta)
scripts/seed-perf.ts       10k görev seed + sorgu süresi ölçümü
```

## Geliştirme sırası

1. ✅ Yönetici kullanıcı yönetimi + davet (Invitation) + Nodemailer/SMTP
   — ayrıca kimlik doğrulama paketi: giriş, şifre sıfırlama, profil (ad/avatar/şifre), IP guard
2. ✅ Project + ProjectMember + Tag
3. ✅ Task CRUD, atama (+ atama e-postası), durum/öncelik, liste ve kanban (@dnd-kit)
4. ✅ Comment + Attachment (markdown yorumlar, @mention, dosya ekleri, mention bildirim kaydı)
5. Notification + ActivityLog
   - ✅ 5A Uygulama içi bildirim: zil + okunmamış sayısı + açılır liste + okundu işaretleme,
     `/notifications` sayfası, socket ile anlık. Tetikleyiciler: atama, mention, durum değişimi
   - ✅ 5C ActivityLog: `logActivity()` ile görev/proje/üyelik/yorum/dosya değişiklikleri,
     görev detayında "Geçmiş", proje `/activity` sayfası (son 100 + kişi/tip filtresi)
   - ✅ 5D Dashboard `/` (bana atanan, gecikmiş, bugün/bu hafta biten, kişi başı açık iş) +
     admin `/admin/reports` (proje bazında durum dağılımı, tamamlanma oranı)
   - ✅ 5B Tercih sayfası `/settings/notifications`: her olay için (atama, mention, durum
     değişimi, vade, sohbet mesajı — `emailOnMessage` tanımlı ama tetikleyicisi yok, v1'de
     sohbette "yeni mesaj" bildirimi yok) e-posta anahtarı + gönderim şekli (anlık/günlük
     özet/kapalı, günlük seçilince saat). `NotificationPreference` kaydı olmayan kullanıcı için
     `getPreferences()` (`src/server/notification-preferences.ts`) varsayılanlarla lazy oluşturur
6. ✅ Socket.io realtime (proje odaları, görev/yorum olayları, otomatik yeniden bağlanma)
7. ✅ Channel + ChannelMessage (proje sohbeti: sonsuz kaydırma, canlı mesaj, yazıyor, okunmamış)
8. E-posta bildirimleri
   - 8A Zamanlanmış işler. ✅ Vade hatırlatmaları (`src/server/due-reminders.ts`): atanan kişiye
     vadeye 1 gün kala ve vade geçince e-posta + bildirim (`DUE_SOON` / `TASK_OVERDUE`), her vade
     için bir kez. node-cron eklenmedi: `src/server/scheduler.ts` 15 dakikada bir tur atar
     (`server.ts` başlatır), `DUE_REMINDER_HOUR` (İstanbul saati, varsayılan 8) öncesinde
     göndermez, `DUE_REMINDERS=off` kapatır. Çift gönderim `ScheduledJobRun` yerine görev
     üzerindeki `dueSoonNotifiedFor` / `overdueNotifiedFor` ile önlenir (atomik `updateMany`;
     vade değişince yeniden gider). 7 günden eski gecikmeler için e-posta gitmez.
     ✅ Günlük özet: tüm e-posta tetikleyicileri (`notifyAssignee`, `notifyMentions`,
     `notifyTaskStatusChanged`, vade hatırlatmaları) tek giriş noktası `queueEmail()`'den geçer
     (`src/server/notification-preferences.ts`) — tercih kapalıysa göndermez, `INSTANT` ise
     hemen gönderir, `DAILY` ise `PendingDigestItem`'a yazar. `src/server/notification-digest.ts`
     (`runDailyDigest`, `scheduler.ts` her turda çağırır) kullanıcının seçtiği saat gelince
     bölümlere ayrılmış (bana atananlar/mention/durum/vade) tek e-posta gönderir ve kalemleri
     siler; boş özet gönderilmez, aynı takvim günü için ikinci kez gönderilmez (`due-reminders.ts`
     ile aynı atomik `updateMany` yaklaşımı, `NotificationPreference.lastDigestSentFor`)
   - 8B Görev e-postası: atamada tam içerik HTML, görev detayında "E-posta olarak gönder"
     (proje üyesi seç veya serbest adres + not), listede toplu seçip tek e-postada tablo halinde;
     gönderim ActivityLog'a düşer
   - SMTP yoksa otomatik adımlar sessizce atlanır (log'a yazılır); manuel gönderim butonu
     kullanıcıya "SMTP yapılandırılmamış" der

## Next.js sürüm notu

@AGENTS.md
