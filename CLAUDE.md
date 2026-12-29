# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Proje: Follow — Ekip içi iş takip ve haberleşme uygulaması

## Çalışma dizini

**Proje kökü bu klasördür (`follow/`). Tüm komutlar burada çalıştırılır** — `npm`, `npx prisma`,
`docker compose`, `git` dahil. Depo kökünden başlıyorsanız önce `cd follow`. Dokümanlardaki
(README.md dahil) tüm komut örnekleri bu dizinde çalıştırılmış varsayılır; `package.json`,
`docker-compose.yml`, `prisma/`, `src/`, `.env` hep buradadır.

## Bağlam

Yaklaşık 200 kişilik bir ekip, görev atama ve takibi. Ekibin ortak bir haberleşme aracı yok; bu uygulama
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
- Arayüz: `docs/follow-handoff/SPEC.md` şartnamesi (bkz. "Tasarım sistemi"); bileşen kütüphanesi yok,
  ortak parçalar `src/components/ui/` altında elle yazılıdır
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
- E2E seçicileri arayüz metnine ve `data-task-card` / `data-column` niteliklerine (`task-board.tsx`)
  bağlıdır; başlık, düğme etiketi veya `?view=` değeri değişirse `e2e/` birlikte güncellenir.
  Tasarım aktarımındaki (Faz 8b) seçici düzeltmeleri yalnızca statik okumayla yapıldı, gerçek
  koşumla doğrulanmadı.
- `design/` ve `docs/follow-handoff/` dışarıdan gelen referanstır: Prettier, ESLint ve tsc
  dışında tutulur, biçimlendirilmez.
- **Docker yoksa** `npx prisma dev -d -n <ad>` yerel bir PostgreSQL açar (çıktıdaki adres
  `DATABASE_URL` olur). Bu sunucu (PGlite) aynı anda **tek bağlantıyı** güvenle kaldırır:
  `.env`'de `DATABASE_POOL_MAX=1` olmalı, yoksa paralel sorgular "Server has closed the
  connection" / `ConnectionClosed` ile düşer; `npm run db:deploy && npm run db:seed` ile uygulama çalıştırılıp
  elle doğrulanabilir. İş bitince `npx prisma dev stop <ad>`.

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
- `src/components/layout/app-shell.tsx` — oturumlu tüm sayfaların iskeleti (`(app)/layout.tsx`
  verisini sunucuda toplar: bildirimler, açık görev sayısı, tema, üye olunan projeler). Masaüstünde
  248px sol menü, ≤900px'te yatay sekme şeridi; `ToastProvider` burada sarılıdır.

**Proje-üstü sayfalar (`/tasks`, `/calendar`, `/team`, `/` Panel):** tek projeye bağlı olmadıkları
için `getProjectAccess()`'ten geçmezler. Yetki kapsamı `loadMemberProjectIds(user.id)` ile kurulur
(arşivlenmemiş üyelik projeleri; `src/server/queries/dashboard.ts`) ve `projectIds` olarak
`src/server/queries/{workspace,calendar,team,dashboard}.ts` sorgularına verilir. Bu sorgulardaki
her `where` `projectId: { in: projectIds }` kapsamında kalmalıdır: URL'den gelen proje/kişi filtresi
kapsamı yalnızca **daraltır**, yerine geçmez. `/team`'de ADMIN arşivlenmemiş tüm projeleri görür.
Bu sayfalardan yapılan mutasyonlar yeni action açmaz, mevcut olanları çağırır
(`setTaskStatusAction` → `assertProjectWritable`). Kurallar `docs/YETKI-MATRISI.md` bölüm 10'da,
testleri `tests/authz/workspace.test.ts`'tedir. Menüdeki "Yeni görev" önce proje seçtirir
(`new-task-project-picker.tsx`), sonra `/projects/[id]?new=1` ile o projenin kendi formunu açar.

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

**Durum nerede tutulur:** görev filtreleri, arama (`q`) ve sıralama **URL query'sinde** (`/tasks`
için ayrı ayrıştırıcı: `parseWorkspaceFilters`, alanlar `q/project/assignee/priority`); liste/pano
tercihi `follow_view` **cookie'sinde** (`list` | `board`, varsayılan `board`; sunucu ilk render'da
doğru görünümü basar, `?view=` önceliklidir). Tema `follow_theme` cookie'sinde (`light` | `dark`):
kök layout `<html data-theme>` olarak basar, cookie yoksa işletim sistemi tercihi geçerlidir.
Takvim ayı URL'de (`/calendar?year=&month=`, **ay 0 tabanlı**); takvimin acil gösterimi, "yalnızca
acil", "tamamlananları göster" ve kişi seçimi kalıcı olmayan istemci state'idir.

**Dosyalar:** yüklemeler `UPLOAD_DIR` altında (`avatars/`, `attachments/`), disk adı UUID, orijinal
ad DB'de. Servis eden route handler'lar yetkiyi kendileri kontrol eder: `/api/avatars/[file]`
(oturum) ve `/api/files/[id]` (dosyanın bağlı olduğu projenin üyeliği; üye değilse 404).

## Tasarım sistemi

Arayüz `docs/follow-handoff/` teslim paketinden aktarıldı. **Doğruluk kaynağı** `SPEC.md` (tokenlar,
ekranlar, kabul listesi), `reference/src/` (çalışan birebir kopya: `follow.css`, `logic.js`,
`FollowApp.jsx`) ve `screens/` (aydınlık/karanlık/mobil görüntüler). Görsel değer tahmin edilmez,
bu dosyalardan alınır.

- **Tokenlar `src/app/globals.css` içinde** (`--color-*`, `--shadow-*`, `--owner-N-base/tint`) ve
  **üç blokta** tanımlıdır: aydınlık `:root`, `prefers-color-scheme: dark` altında
  `:root:not([data-theme="light"])` ve `:root[data-theme="dark"]`. Karanlık değerler iki yerde
  tekrarlanır; token eklerken/değiştirirken üçü de güncellenir.
- Tailwind'in `@theme` bloğu yalnızca yazı tipini tanımlar; renkler keyfi değerle kullanılır
  (`bg-[var(--color-accent)]`, `border-[var(--color-divider)]`,
  `color-mix(in_srgb,var(--color-text)_7%,transparent)`), soluk metin için `.text-muted`, başlık için
  `font-heading`. Tailwind'in hazır paleti (`zinc-*` vb.) karanlık modda dönmez, yeni kodda
  kullanılmaz.
- Değişmez kurallar (SPEC §2): **hiçbir yerde köşe yuvarlama yok** (`rounded-*` kullanma), bölüm
  ayırıcıları 2px / satır içi 1px `--color-divider`, her şey sola yaslı, Archivo 400/600/800.
- Tek kırılım 900px'tir ve `min-[901px]:` ile yazılır (`md:`/`lg:` değil).
- Archivo `next/font/google` ile **build sırasında** indirilip yerelden sunulur; çalışma zamanında
  internet gerekmez ama build makinesinde gerekir.
- E-postalar CSS değişkeni ve karanlık mod desteklemez: `src/lib/mail/tokens.ts` aynı tokenların
  sabit aydınlık karşılıklarını tutar, şablonlar bunları inline stil olarak kullanır.
- Takvim çubuğu renkleri (`src/lib/owner-color.ts`): 6 renk, üyelik projelerindeki aktif
  kullanıcılara **kayıt tarihine göre sırayla** atanır ve 6'dan sonra döner; renk CSS token olduğu
  için karanlık modda JS dalı gerekmez.
- **Takvim yerleşimi** (`src/lib/calendar.ts`): `buildMonth` / `barLook` `reference/src/logic.js`'den
  birebir taşınmış saf fonksiyonlardır (hafta bölme, şerit yerleşimi, hafta taşması ◂▸). Tüm
  tarihler UTC gece yarısı ms'dir. Değişiklik `tests/unit/calendar.test.ts` ile birlikte yapılır.
  Sorgu (`queries/calendar.ts`) yalnızca `monthWeekWindow()` aralığına düşen görevleri çeker.

SPEC'ten bilinen sapmalar: giriş sonrası açılış `/` (Panel), Takvim değil; menüde ek olarak
"Projeler" var, "Raporlar" ve "Kullanıcılar" yalnız ADMIN'e görünür; `User`'da unvan alanı olmadığı
için Ekip ekranı rol etiketini (Yönetici/Üye) gösterir; kapasite `team/page.tsx` içinde sabit 6'dır.

Tüm ekranlar tokenlara taşındı; `src/` altında `zinc-*`, `rounded-*`, `md:`/`lg:` kalmadı.
Yeni sayfalar `src/components/ui/page-header.tsx`'teki `PageHeader` (üst satır + 40px başlık +
2px çizgi), `Section` (2px çizgili bölüm başlığı) ve `TABLE_*` sınıflarıyla kurulur.
`Chip` ve `Dropdown` hazırdır ama henüz tüketicisi yoktur.

## Ağ kısıtı

- nginx yalnızca şirket IP bloklarına izin verir (ALLOWED_NETWORKS env'i,
  örn. 10.0.0.0/8,192.168.0.0/16), diğerleri 403
- Uygulama da aynı listeyi iki katmanda kontrol eder (`server.ts` + `src/proxy.ts`)
- `TRUST_PROXY` CIDR listesiyse X-Forwarded-For / X-Real-IP yalnızca o ağlardan
  (yani nginx'ten) gelen isteklerde dikkate alınır ve nginx'in eklediği **son** adres kullanılır;
  `TRUST_PROXY=true` ise zincirin tamamına güvenilip **ilk** adres kullanılır.
  Geliştirmede (NODE_ENV != production) localhost her zaman izinlidir
- Sunucu portları dışarıya açılmaz; yalnızca nginx 80/443 iç ağa bakar
- **Üretimde `ALLOWED_NETWORKS` zorunludur:** boş veya tümü geçersizse `server.ts` başlamayı
  reddeder (`ALLOW_ALL_NETWORKS=true` ile bilinçli olarak açılır); `AUTH_SECRET` eksikse de başlamaz
- `ENABLE_HTTPS=true` iken nginx 80'i 443'e yönlendirir (`NGINX_HTTP_ACTION`,
  `docker/nginx/10-follow-config.envsh`). Sertifika yoksa `scripts/make-cert.sh` kendinden
  imzalı üretir. Sıkıştırmayı nginx yapar; Next'te `compress: false`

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
  projeleri görür (üye olmayana 404). Proje oluşturma ADMIN'de; üye yönetimi, arşivleme
  ve proje silme OWNER'da; görev ekleme/düzenleme tüm üyelerde; görevi oluşturan veya OWNER siler
- **Birimler (`Team`, arayüzde "Birim"):** sistem geneli, yalnızca ADMIN yönetir. `/admin/teams`
  (`src/server/actions/teams.ts`) birim oluşturur/düzenler/siler ve **birime kullanıcı atar**
  (`setTeamMembersAction`). Aynı üyelik `/admin/users` sayfasından da verilir: davet ve doğrudan
  oluşturma formlarında birim seçilir, mevcut kullanıcının birimleri satırından düzenlenir
  (`setUserTeamsAction`, `src/server/actions/users.ts`). Kullanıcı tarafı `syncUserTeams()`,
  birim tarafı `syncTeamMembers()` (`src/server/teams.ts`) kullanır; davetteki seçim
  `Invitation.teamIds`'te durur ve kabulde eklenir. Görev kişiye, birime ya da ikisine birden atanabilir
  (`Task.teamId`). Birime atamada `notifyTeam()` (`src/server/notifications.ts`) birimin **aktif
  ve projeye üye** kişilerine bildirim + e-posta gönderir; birim üyeliği proje erişimi vermez.
  Birim seçiliyse açıklamadaki `@mention` otomatik atama yapmaz. Filtre değerleri
  `team=mine|none|<id>` (`teamWhere`, `src/lib/task-filters.ts`); Panel'deki "bana atanan",
  birimlerime verilmiş ve kimseye atanmamış işleri de içerir. Proje etiketleri (`Tag`)
  arayüzden kaldırıldı (kart, filtre, rozet, ekleme/silme action'ı yok); tablolar DB'de durur
  ve formlar mevcut `tagIds`'i gizli input olarak geri gönderir, çünkü `updateTaskAction`
  etiketleri silip yeniden yazar
- Görev filtreleri ve sıralama URL query'sinde; liste/pano tercihi `follow_view` cookie'sinde,
  varsayılan görünüm **Pano** (arayüzde "Kanban" değil "Pano" denir, URL değeri `view=board`)
- Kanban sütun sırası `Task.position` alanındadır; sürükle-bırak iyimser, hata olursa geri alınır.
  Projeler-arası `/tasks` panosunda sürükleme **yalnızca durumu** değiştirir (`setTaskStatusAction`);
  kartlar farklı projelerden geldiği için `position`'a dokunmaz
- `Task.startDate` isteğe bağlıdır ve takvim çubuğunun başıdır; boşsa `dueDate` kullanılır (tek
  günlük iş). Başlangıç terminden sonraysa sunucu terminle eşitler (`createTaskWithNextNumber` ve
  `updateTaskAction`). **Terminsiz görev takvimde görünmez**; iptal edilenler takvimde ve sayımlarda
  yoktur (Raporlar'daki durum dağılımı hariç)
- Görev detayında Durum/Öncelik/Atanan/Başlangıç/Termin her değişiklikte anında kaydedilir
  (`task-quick-fields.tsx`, ayrı "Kaydet" yok); başlık/açıklama "Düzenle" akışında kalır.
  Liste satırındaki durum seçimi de anında kaydeder. Arşivli projede panel salt-okunur rozetlere düşer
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
- Sohbet mesajı silinebilir (`deleteMessageAction`): gönderen veya yönetici (üyeyse), arşivli
  projede değil. Yumuşak silme (`deletedAt`), gövde boşaltılır, ekler diskten silinir. Düzenleme
  v1'de yok (`editedAt` hazır)
- Mesajdan görev oluşturulduğunda metin başlık olur (markdown işaretleri temizlenir),
  açıklamada mesaja `#m-<id>` bağlantısı kalır
- Realtime olayları içerik taşımaz: istemci olayı alınca sunucudan yeniden çeker (yetki tek yerde kalır).
  Kendi yaptığı işlemin olayını istemci yok sayar (`actorId`), çünkü onu zaten revalidatePath getirir
- Pasife alınan kullanıcının açık oturumu bir sonraki istekte düşer
  (dal.ts kullanıcıyı her istekte DB'den okur → /logout → /login?error=disabled)
- **İki aşamalı doğrulama zorunludur:** şifre doğruysa TOTP kurulu hesapta Google Authenticator
  kodu istenir; kurulu değilse oturum yalnızca `/setup-2fa` açar, QR okutulmadan uygulamaya
  girilemez. Kayıt bitince oturum açık kalır; JWT `tfa` bayrağı `unstable_update` ile DB'den
  yenilenir. Sonraki girişlerde şifre + kod istenir. Kullanıcı 2FA kapatamaz; yönetici
  `/admin/users` üzerinden sıfırlar (`resetUserTotpAction`)
- **Şifre değişince diğer oturumlar düşer:** `User.sessionVersion` giriş anında JWT'ye
  (`token.sv`) yazılır, `dal.ts` ve socket el sıkışması DB'dekiyle karşılaştırır. Şifreyi
  değiştiren her yol (`changePasswordAction`, yönetici sıfırlaması, bağlantıyla sıfırlama)
  `sessionVersion: { increment: 1 }` yapmak zorundadır. Kendi şifresini değiştiren oturum
  içeride kalır (`unstable_update` JWT'yi yeni `sv` ile yeniler); bir sonraki girişte yeni şifre geçerlidir
- **Giriş hız sınırı `authorize()` içinde sayılır** (`src/lib/auth.ts`), form action'ında değil:
  Auth.js'in `/api/auth/callback/credentials` ucu doğrudan çağrılabildiği için sayım tek yerde
  durmalıdır. `loginAction` yalnızca `peekRateLimit` ile ön kontrol yapar
- Görev veya proje silinirken ek dosyalar da diskten silinir: satırlar cascade ile gittiği için
  adlar silmeden **önce** toplanır (`storedNamesOfTask` / `storedNamesOfProject`,
  `src/server/attachments.ts`). Cascade ile ek silen yeni bir yol eklerseniz aynısını yapın
- **Vade hatırlatma süresi projeye göredir** (`Project.dueReminderDays`, varsayılan 1, 0 = vadeden
  önce gönderme; seçenekler `DUE_REMINDER_OPTIONS`, `src/lib/validation/projects.ts`). Yeni proje
  formunda ve proje "Düzenle" formunda seçilir (`due-reminder-select.tsx`). `runDueReminders`
  vadesine en çok o kadar gün kalmış görevleri hatırlatır (her vade için bir kez); "gecikti"
  uyarısı bu ayardan bağımsızdır
- **Kullanıcı silme yumuşaktır** (`deleteUserAction`, `User.deletedAt`): satır kalır çünkü yorum,
  mesaj, görev ve aktivite FK'ları `Restrict`'tir; e-posta `silindi-<id>@silindi.invalid` yapılır
  (gerçek adres yeniden kullanılabilir), üyelikler/bildirimler silinir, görevleri atanmamış olur,
  tek sahibi olduğu projeler silen yöneticiye geçer. Silinmiş hesap `isActive=false` olduğu için
  mevcut tüm `isActive` filtreleri onu zaten dışlar; **tüm kullanıcıları listeleyen yeni bir sorgu
  `deletedAt: null` süzmelidir** (`admin/users/page.tsx`)
- Projeden çıkarılan üyenin soketi odadan atılır (`evictFromProject`), pasife alınan veya şifresi
  değişen kullanıcının soketi kapatılır (`disconnectUser`)

## Bilinmesi gereken tuzaklar

- **React 19 form'u aksiyondan sonra sıfırlar.** Doğrulama hatasında kullanıcının yazdığı kaybolmasın
  diye action'lar `stamp` (her yanıtta değişir) + ham değerleri döner; formlar alanları
  `key={state.stamp}` ile yeniden kurar (`task-form.tsx`, `comment-form.tsx`).
- **ESLint React Compiler kuralları hata veriyor:** effect içinde `setState` çağırma (prop
  değişimini render sırasında karşılaştır — bkz. `task-board.tsx`), bileşen gövdesinde
  `document.cookie` gibi dış değerlere yazma (modül seviyesindeki yardımcıya taşı — bkz.
  `view-toggle.tsx`, `theme-toggle.tsx`). Tarayıcıdan okunan dış değer (işletim sistemi teması)
  `useSyncExternalStore` ile alınır.
- **İstemci bileşenleri `src/lib/uploads.ts` import etmemeli** (node:fs çeker, Turbopack build'i
  kırılır). Uzantı/boyut sabitleri için `src/lib/attachment-types.ts` kullanılır. Avatar adresi
  de buna dahildir: `avatarUrl()` sunucuda (sayfa / `project-view.tsx`) çağrılır ve istemciye hazır
  kart tipi verilir (`BoardCard`, `ListRow`, `WorkspaceTaskCard`). Faz 3'te `task-list.tsx` bunu
  ihlal edip proje sayfasını tamamen kırmıştı.
- **Form başarısında yan etki (pencereyi kapatma, toast) `useActionState`'e verilen sarmalayıcı
  action içinde yapılır** (`task-form.tsx` `onSaved`, `team-forms.tsx`); effect içinde setState
  React Compiler kuralına takılır.
- **Test fixture istemcisinin havuzu `max: 2`'dir** (`tests/setup/fixtures.ts`): `prisma dev`
  test veritabanının bağlantı sınırı 10'dur; iki havuz birlikte bunu aşarsa testler
  "Connection terminated unexpectedly" ile düşer.
- **`"use server"` dosyaları yalnızca async fonksiyon export edebilir:** sabit veya nesne
  export edilirse derleme değil çalışma zamanı hatası alınır (tsc yakalamaz). İstemcinin de
  göreceği sabitler `src/lib/validation/*` altına konur (ör. `SMTP_NOT_CONFIGURED`).
- **`TaskQuickFields` `updateTaskAction`'ın tam yükünü gönderir**: görünmeyen alanlar (başlık,
  açıklama, etiketler) gizli input olarak taşınır, çünkü action etiketleri silip yeniden yazar ve
  tüm alanları günceller. Görev şemasına alan eklerseniz `task-form.tsx` ile birlikte
  `task-quick-fields.tsx`'e de ekleyin; yoksa anında kaydetme o alanı sıfırlar.
- **Kontrolsüz input sunucudan gelen yeni değeri yansıtmaz** (`defaultValue` bir kez uygulanır):
  başka bileşenden/realtime'dan değişebilen alanlar `key={task.status}` gibi değere bağlı anahtarla
  yeniden kurulur (`task-list.tsx`).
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
- **`tests/setup/app-env.ts` `@/server/realtime`'ı elle mock'lar:** oradan yeni bir fonksiyon
  export edip action'larda kullanırsanız mock listesine de ekleyin, yoksa yetki testlerinde
  `undefined is not a function` alırsınız.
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
src/server/teams.ts        existingTeamIds/UserIds + syncUserTeams/syncTeamMembers (üyelik yazımı)
src/server/notifications.ts createNotifications + atama/mention/durum tetikleyicileri
src/server/activity.ts     logActivity + fieldChange (aktivite kaydının tek girişi)
src/server/due-reminders.ts Vade hatırlatma turu (yarın biten / gecikmiş, idempotent)
src/server/notification-preferences.ts getPreferences (lazy varsayılan) + queueEmail (tek e-posta girişi)
src/server/notification-digest.ts runDailyDigest (gunluk ozet turu, idempotent)
src/server/scheduler.ts    Uygulama içi zamanlayıcı (server.ts başlatır, tek süreç)
src/lib/activity.ts        ActivityMeta, eylem etiketleri, tek satırlık Türkçe özet
src/server/queries/activity.ts  Görev geçmişi, proje aktivitesi, dashboard son aktiviteler
src/server/queries/dashboard.ts Panel istatistikleri, loadMemberProjectIds, kişi başı yük, proje raporu
src/server/queries/workspace.ts Projeler-arası /tasks görevleri + filtre ayrıştırma
src/server/queries/calendar.ts  Takvim sahipleri (renk ataması) + ay penceresindeki görevler
src/server/queries/team.ts      Ekip ekranı: kişi başı durum dağılımı
src/server/queries/teams.ts     Birim seçenekleri, "birimlerim", yönetici birim/üye listesi
src/server/queries/notifications.ts Zil verisi (son 20 + okunmamış sayısı)
src/components/layout/    AppShell (sol menü / mobil şerit), tema düğmesi, bildirim zili, menü simgeleri
src/components/ui/        Ortak parçalar: Button, Input, Badge, Avatar, Alert, Modal, Chip, Checkbox,
                           Switch, Dropdown, BulkActionBar, Toast
src/app/globals.css        Tasarım tokenları (aydınlık + karanlık ×2)
src/lib/calendar.ts        Aylık Gantt yerleşimi (buildMonth/barLook, saf)
src/lib/owner-color.ts     Takvimde kişi → renk yuvası
src/lib/theme-preference.ts Tema cookie'si (follow_theme)
src/lib/mail/tokens.ts     E-posta için sabit aydınlık tokenlar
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
src/app/(app)/             Oturum gerektiren sayfalar: / (Panel), tasks, calendar, team,
                           admin/users, admin/reports, notifications, settings/notifications,
                           profile, projects, projects/[id]/{chat,activity},
                           projects/[id]/tasks/[taskId]
src/app/api/               auth, health, avatars/[file], files/[id]
src/components/projects/   Proje ekranı: liste, kanban, yan panel, yorumlar, üye kartı
prisma/                    şema, migration'lar, seed
docker/                    entrypoint + nginx (templates/, proxy.inc, 10-follow-config.envsh)
docker-compose.prod.yml    Üretim yığını (app + postgres + nginx, port yayınlamaz)
scripts/trace-closure.mjs  outputFileTracingIncludes listesini üretir (--check ile doğrular)
scripts/make-cert.sh       İç ağ için kendinden imzalı HTTPS sertifikası üretir
scripts/backup.sh          pg_dump + uploads tar'ı, tarihli, BACKUP_KEEP_DAYS gün saklar
scripts/restore.sh         Yedekten geri yükleme (onay ister, app'i durdurur)
docs/KURULUM.md            Sunucuya kurulum (Türkçe)
docs/KAPASITE.md           ~200 kullanıcı: sunucu, hız sınırı, havuz, kota
docs/YETKI-MATRISI.md      Rol × kaynak × işlem matrisi (tests/authz/ ile eşleşir)
docs/GUVENLIK.md           Güvenlik kontrol listesi ve denetim sonucu
docs/follow-handoff/       Tasarım teslim paketi: SPEC.md, reference/ (çalışan kopya), screens/
design/                    Tasarım aracının özgün HTML çıktısı (lint/format/tsc dışında)
src/server/rate-limit.ts   Bellek içi kayan pencere (HTTP, soket, giriş, davet, e-posta)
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
   - ✅ 8B Görev e-postası: atama e-postası görevin tam içeriğini taşır (açıklama, tarihler,
     etiketler). Görev detayında "E-posta olarak gönder", proje listesinde satır seçip
     `BulkActionBar` ile toplu gönderim (tek e-postada tablo). Action'lar
     `src/server/actions/task-email.ts`, ortak içerik yükleyici `src/server/task-mail.ts`
     (`loadMailTasks`, yetki kontrolü yapmaz — çağıran yapar), şablonlar `taskForwardMail` /
     `taskListMail`. Alıcı = projenin aktif üyeleri + serbest adres (`MAIL_ALLOWED_DOMAINS` ile
     sınırlanabilir); her alıcıya ayrı e-posta, kullanıcı başına saatte 20 gönderim
     (`TASK_EMAIL_RULE`). Gönderim okuma sayılır, arşivli projede de açıktır; `TASK_EMAILED`
     aktivitesi yazılır. SMTP yoksa düğme devre dışıdır ve "SMTP yapılandırılmamış" der
     (`isMailConfigured()`); otomatik adımlar sessizce atlanır (log'a yazılır)
   - Projeler-arası `/tasks` listesinde toplu e-posta yok (görevler farklı projelerden gelir;
     toplu gönderim tek projeyle sınırlıdır)
9. ✅ Tasarım aktarımı (`docs/follow-handoff/`, commit'lerde "Faz 1–8b"): tokenlar + sol menü +
   karanlık mod, Panel, proje içi pano/liste + projeler-arası `/tasks`, anında kaydeden görev
   detayı, `/calendar` (aylık Gantt, `Task.startDate`), `/team`, Raporlar grafikleri, bildirim
   merkezi, e-posta şablonları, kimlik doğrulama ekranları ve kalan tüm ekranlar (kullanıcılar,
   profil, projeler, aktivite, sohbet, formlar)

## Next.js sürüm notu

@AGENTS.md
