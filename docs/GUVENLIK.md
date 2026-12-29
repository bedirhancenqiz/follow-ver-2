# Güvenlik Kontrol Listesi

Yayına almadan önce yapılan denetimin sonucu. Her satırın karşılığı ya bir test ya bir
kod konumudur. **Durum** sütunu bu denetimde bulunan hâli değil, **düzeltmeden sonraki**
hâli gösterir.

| #   | Konu                               | Durum              | Nerede                                                         |
| --- | ---------------------------------- | ------------------ | -------------------------------------------------------------- |
| 1   | Rate limit — giriş                 | ✅ eklendi         | `src/server/rate-limit.ts`, `src/app/(auth)/login/actions.ts`  |
| 2   | Rate limit — davet                 | ✅ eklendi         | `src/server/actions/users.ts`                                  |
| 3   | Rate limit — şifre sıfırlama       | ✅ eklendi         | `src/server/actions/password-reset.ts`                         |
| 4   | Rate limit — token deneme          | ✅ eklendi         | `invitation.ts`, `password-reset.ts`                           |
| 5   | CSRF                               | ✅ zaten korunuyor | Next.js server action Origin kontrolü + Auth.js CSRF token     |
| 6   | Dosya tipi doğrulama (magic bytes) | ✅ eklendi         | `src/server/file-signature.ts`                                 |
| 7   | Path traversal                     | ✅ zaten korunuyor | `src/lib/uploads.ts` ad kalıpları                              |
| 8   | XSS (markdown)                     | ✅ zaten korunuyor | `src/lib/markdown.tsx` — ham HTML üretmez                      |
| 9   | Şifre politikası                   | ✅ sıkılaştırıldı  | `src/lib/validation/users.ts` — 12+, büyük/küçük harf, rakam   |
| 10  | Oturum süresi                      | ✅ 7 gün           | `src/lib/auth.config.ts`                                       |
| 11  | Güvenlik header'ları               | ✅ eklendi         | `docker/nginx/security-headers.inc`                            |
| 12  | Bilinen zafiyetli bağımlılık       | ✅ güncellendi     | Next 16.5.3, nodemailer 11, `npm audit`                        |
| 13  | Proje-üstü sayfalarda kapsam       | ✅ düzeltildi      | `src/server/queries/workspace.ts`                              |
| 14  | Giriş hız sınırının atlatılması    | ✅ düzeltildi      | `src/lib/auth.ts` (`authorize`)                                |
| 15  | Şifre değişince oturum iptali      | ✅ eklendi         | `User.sessionVersion`, `src/lib/dal.ts`                        |
| 16  | Silinen içeriğin dosyaları         | ✅ düzeltildi      | `src/server/attachments.ts`                                    |
| 17  | Arşivli projede görev silme        | ✅ düzeltildi      | `src/server/actions/tasks.ts`                                  |
| 18  | Realtime'da bayat üyelik           | ✅ düzeltildi      | `src/server/realtime.ts`                                       |
| 19  | Ağ kısıtı boşsa açık çalışma       | ✅ düzeltildi      | `server.ts`                                                    |
| 20  | İç ağda düz metin trafik           | ✅ varsayılan açık | `ENABLE_HTTPS=true`, sertifika yoksa kendinden imzalı üretilir |
| 21  | Süper yönetici ele geçirme         | ✅ düzeltildi      | `src/server/actions/users.ts`                                  |
| 22  | SMTP parolası                      | ✅ mühürlendi      | `src/lib/secret-box.ts`, `mail-admin.ts`                       |
| 23  | Şifre/sıfırlama bağlantısı logda   | ✅ düzeltildi      | `src/lib/mail/index.ts`                                        |
| 24  | Alan adı kısıtı aşımı              | ✅ düzeltildi      | `isAllowedRecipient`                                           |
| 25  | Kasıtlı hesap kilitleme            | ✅ düzeltildi      | giriş sınırı IP ve IP+e-posta                                  |
| 26  | Geçici şifre                       | ✅ düzeltildi      | e-postada yok, ilk girişte değiştirilir                        |
| 27  | Çıkış sonrası oturum               | ✅ düzeltildi      | `src/app/logout/route.ts` `sessionVersion`                     |
| 28  | İki aşamalı doğrulama              | ✅ zorunlu         | `src/lib/totp.ts`, `/setup-2fa`, giriş                         |
| 29  | Yönetici işlem kaydı               | ✅ eklendi         | `ActivityLog`, `/admin/users`                                  |
| 30  | Genel istek / socket sınırı        | ✅ eklendi         | `server.ts`, `realtime.ts`                                     |
| 31  | DB yüksek yetki                    | ✅ kısıtlandı      | `scripts/ensure-app-role.mjs`                                  |
| 32  | Şifresiz yedek / komut çalıştırma  | ✅ düzeltildi      | `scripts/backup.sh`, `restore.sh`                              |
| 33  | Yanlış compose ile kurulum         | ✅ düzeltildi      | `docker-compose.yml` yalnızca postgres                         |

---

## 1-4. Rate limit

Bellek içi kayan pencere (`src/server/rate-limit.ts`). Tek instance varsayımı — uygulama
tek Node sürecinde çalışır, bu yüzden Redis gerekmez. Süreç yeniden başlarsa sayaçlar
sıfırlanır; amaç otomatik deneme saldırılarını yavaşlatmaktır.

| İşlem                          | Sınır          | Anahtar                                |
| ------------------------------ | -------------- | -------------------------------------- |
| Genel HTTP                     | Dakikada 600   | istemci IP                             |
| Socket.io el sıkışması         | Dakikada 120   | istemci IP                             |
| Giriş                          | 5 dakikada 5   | e-posta **ve** IP (ikisi ayrı sayılır) |
| Şifre sıfırlama isteği         | 15 dakikada 3  | e-posta **ve** IP                      |
| Davet gönderme                 | Saatte 80      | yönetici id'si                         |
| Davet/sıfırlama token'ı deneme | 15 dakikada 10 | IP                                     |
| Tüm e-posta                    | Saatte 4000    | sistem                                 |

200 kullanıcı hedefi ve sunucu boyutu `docs/KAPASITE.md` içindedir.

Doğru şifreyle giriş sayacı sıfırlar. Sınır aşıldığında `log.warn("hız sınırı aşıldı")`
düşer — saldırı tespiti için.

**Test:** `tests/unit/rate-limit.test.ts` (11 test), `e2e/01-login.spec.ts`.

## 5. CSRF

Ek bir önlem gerekmedi:

- **Server action'lar** — Next.js her action isteğinde `Origin` başlığını `Host` ile
  karşılaştırır; uyuşmazsa isteği reddeder. Tüm mutasyonlar server action'dır.
- **Auth.js** — giriş/çıkış uçları kendi CSRF token'ını kullanır.
- **Cookie** — oturum cookie'si Auth.js tarafından `SameSite=Lax` ile yazılır, yani
  başka bir siteden POST ile gönderilmez.

## 6. Dosya tipi doğrulama

Önceden yalnızca **uzantı** izin listesi vardı; içerik hiç okunmuyordu. Artık dosyanın
ilk 512 baytı uzantıyla karşılaştırılır (`src/server/file-signature.ts`):

- İmzası sabit türler (png, jpg, gif, bmp, webp, pdf, zip/docx/xlsx/pptx/odt/ods,
  doc/xls/ppt, 7z) bayt bayt doğrulanır.
- Düz metin türlerinde (txt, md, csv, log, json, eml) imza yoktur; kural "içerikte NUL
  baytı olmayacak" — binary bir dosya `.txt` adıyla geçemez.

Ek olarak servis edilen `content-type` **daima** uzantı tablosundan gelir, tarayıcının
bildirdiği `mimeType`'a güvenilmez; `/api/files` ve `/api/avatars` yanıtlarında
`X-Content-Type-Options: nosniff` vardır.

> Avatar yüklemesi eskiden yalnızca `file.type`'a (tarayıcının söylediği) bakıyordu.
> Artık içerik de doğrulanıyor.

**Test:** `tests/unit/file-signature.test.ts` (21 test).

## 7. Path traversal

Diskteki ad **daima** uygulama tarafından üretilir (avatar: 32 hex + uzantı, ek dosya:
UUID + uzantı). Dışarıdan gelen ad servis edilmeden önce kalıba uymak zorundadır:

```
AVATAR_NAME_RE  = /^[0-9a-f]{32}\.(png|jpg|webp|gif)$/
STORED_NAME_RE  = /^[0-9a-f-]{36}\.[0-9a-z]{1,5}$/
```

`.`, `/`, `\` bu kalıplara giremez. Kullanıcının gördüğü orijinal ad veritabanındadır ve
diske hiç yazılmaz; `content-disposition` içinde `encodeURIComponent` ile kaçırılır.

## 8. XSS

`src/lib/markdown.tsx` harici kütüphane kullanmaz ve **ham HTML üretmez** — yalnızca
React elemanı döndürür, dolayısıyla React tüm metni kaçırır. `dangerouslySetInnerHTML`
projede hiç kullanılmıyor.

Bağlantılarda `safeHref()` yalnızca `http://`, `https://`, `mailto:` ve tek `/` ile başlayan
adresleri kabul eder; `javascript:`, `data:` ve `//evil` reddedilir. Görünen metin hedeften
farklıysa gerçek adres parantez içinde yazılır.

**Test:** `tests/unit/markdown-xss.test.tsx` — script/iframe/img-onerror
enjeksiyonu, `javascript:`/`data:`/`vbscript:` şemaları, `//` aşımı, mention adında HTML.

## 9. Şifre politikası

En az 12 karakter, büyük harf, küçük harf ve rakam zorunludur (`passwordSchema`).
Yaygın şifreler ve ad/e-posta içeren şifreler `passwordPolicyError` ile reddedilir.
Yönetici geçici şifre verdiyse ilk girişte değiştirilmesi istenir.

## 10. Oturum süresi

JWT, `maxAge` 7 gün (`src/lib/auth.config.ts`). Ek olarak `src/lib/dal.ts` her istekte
kullanıcıyı veritabanından okur; **pasife alınan hesabın açık oturumu bir sonraki
istekte düşer**, 7 gün beklenmez.

Şifre sıfırlama token'ı 1 saat, davet 72 saat, ikisi de tek kullanımlık; sıfırlama
token'ı veritabanında SHA-256 özeti olarak durur.

## 11. Güvenlik header'ları (nginx)

`docker/nginx/security-headers.inc` her iki server bloğuna dahil edilir:

| Header                      | Değer                                                                       |
| --------------------------- | --------------------------------------------------------------------------- |
| `X-Content-Type-Options`    | `nosniff`                                                                   |
| `X-Frame-Options`           | `DENY`                                                                      |
| `Referrer-Policy`           | `same-origin`                                                               |
| `Permissions-Policy`        | kamera/mikrofon/konum/ödeme/usb kapalı                                      |
| `Content-Security-Policy`   | `default-src 'self'` temelli, `frame-ancestors 'none'`, `object-src 'none'` |
| `Strict-Transport-Security` | yalnızca HTTPS açıkken, `max-age=15768000`                                  |

`server_tokens off` ile nginx sürümü gizlenir.

> CSP'de `script-src` içinde `'unsafe-inline'` var — Next.js'in satır içi
> script'leri için gerekli. Üretimde `'unsafe-eval'` yoktur.

**Test:** `scripts/test-network.sh` 4. bölüm.

## 12. Bağımlılık zafiyetleri

Doğrudan bağımlılıklar yamalı sürümlere çekildi: Next.js 16.5.3, nodemailer 11.
`disableFileAccess` ve `disableUrlAccess` taşıyıcıda açıktır. Kalan geçişli uyarılar
`npm audit` ile izlenir.

---

## Denetimde bulunan ve düzeltilen gizli hata

`src/server/realtime.ts`, `@auth/core/jwt`'i import ediyordu ama **`@auth/core`
`package.json`'da tanımlı değildi** — yalnızca npm'in `next-auth`'un bağımlılığını üst
seviyeye çıkarmasına (hoisting) güveniyordu. Bağımlılık ağacı değiştiğinde paket
`next-auth/node_modules/` altına indi ve derleme kırıldı.

Düzeltme: `@auth/core` doğrudan bağımlılık olarak, `next-auth`'un kullandığı sürüme
(`0.41.3`) sabitlendi.

---

## 13-20. İkinci denetim (tasarım aktarımından sonra)

Tasarım aktarımıyla gelen yeni sayfalar ve mevcut kodun yeniden okunmasıyla bulunanlar.

### 13. Proje-üstü sayfalarda kapsam (yüksek)

`/tasks?project=<id>` filtresi üyelik kapsamını **daraltmak yerine onun yerine geçiyordu**:
proje id'sini bilen herhangi bir kullanıcı, üyesi olmadığı projenin görev başlıklarını,
atananlarını ve terminlerini görebiliyordu. Artık filtre yalnızca üyelik listesinin içinden
seçer; yabancı proje id'si boş sonuç döner.

**Kural:** `/tasks`, `/calendar`, `/team`, Panel sorgularındaki her `where`
`projectId: { in: projectIds }` kapsamında kalır. **Test:** `tests/authz/workspace.test.ts`.

### 14. Giriş hız sınırının atlatılması (yüksek)

Sınır yalnızca giriş formunun action'ında sayılıyordu. Auth.js'in kendi ucu
(`POST /api/auth/callback/credentials`) doğrudan çağrılınca sayaç hiç işlemiyor, parola
denemesi sınırsız yapılabiliyordu. Sayım `authorize()` içine taşındı; hangi yoldan gelirse
gelsin her deneme sayılır. Form yalnızca ön kontrol yapar (`peekRateLimit`).

Ayrıca oturum içinden şifre değiştirmede mevcut şifre denemesi 15 dakikada 5 ile sınırlandı.

### 15. Şifre değişince oturum iptali (orta)

JWT oturumu 7 gün geçerli ve şifre değişse de düşmüyordu: hesabı ele geçiren biri, kullanıcı
şifresini değiştirdikten sonra da içeride kalıyordu. `User.sessionVersion` eklendi; giriş
anındaki değer JWT'ye yazılır, `dal.ts` her istekte veritabanındakiyle karşılaştırır. Şifre
değiştirme, yönetici sıfırlaması ve bağlantıyla sıfırlama bu sayıyı artırır → hesabın **tüm**
oturumları (ve açık soketleri) düşer. Kendi şifresini değiştiren oturum JWT yenilenerek içeride kalır;
bir sonraki girişte yeni şifre geçerlidir.

Alan eklenmeden önce üretilmiş token'larda değer yoktur ve 0 sayılır; güncelleme sırasında
kimsenin oturumu düşmez.

### 16. Silinen içeriğin dosyaları (orta)

Görev veya proje silinince veritabanı satırları cascade ile gidiyor ama ek dosyalar diskte
kalıyordu: "silindi" sanılan belgeler sunucuda ve yedeklerde yaşamaya devam ediyordu. Artık
silmeden önce dosya adları toplanır ve silme başarılı olunca dosyalar da kaldırılır.

> Bu düzeltmeden **önce** silinmiş içeriğin dosyaları hâlâ `UPLOAD_DIR/attachments` altında
> olabilir. Veritabanında karşılığı olmayan dosyaları temizlemek ayrı, tek seferlik bir iştir.

### 17. Arşivli projede görev silme (düşük)

`deleteTaskAction` yalnızca üyeliğe bakıyordu; matristeki "arşivli projede yazma yok" kuralı
silme için uygulanmıyordu. `assertProjectWritable` ile hizalandı.

### 18. Realtime'da bayat üyelik (düşük)

Soket, bağlandığı andaki üyelik listesini kullanıyordu: projeden çıkarılan veya pasife alınan
kullanıcı yeniden bağlanana kadar olayları ("şu görev değişti", "X yazıyor") almaya devam
ediyordu. Olaylar içerik taşımadığı için sızan şey etkinlik bilgisiydi. Artık üyelikten
çıkarılan soket odadan atılır, pasife alınan / şifresi değişen kullanıcının soketi kapatılır.

### 19. Ağ kısıtı boşsa açık çalışma (orta)

`ALLOWED_NETWORKS` boşken (veya yazım hatasıyla tümü geçersizken) uygulama yalnızca uyarı
yazıp **herkese açık** çalışıyordu. Üretimde artık başlamayı reddeder. Bilinçli olarak açmak
için `ALLOW_ALL_NETWORKS=true` gerekir. `AUTH_SECRET` eksikse de başlamaz.

### 20. İç ağda düz metin trafik

Üretim compose dosyasında `ENABLE_HTTPS` varsayılan olarak açıktır. Sertifika yoksa nginx
açılışta kendinden imzalı üretir; şirket CA'sı varsa `scripts/make-cert.sh` veya kendi
sertifikanız kullanılır. 80 portu HTTPS'e yönlendirir.

### Görev e-postası (8B)

Görevin içeriği e-posta ile kurum dışına çıkabilecek tek yoldur. Önlemler:

- Gönderen projenin üyesi olmalı; başka projenin görevi gönderilemez, toplu gönderime araya
  karıştırılamaz.
- Üye alıcılar projenin aktif üyeleri arasından seçilir; serbest adresler
  `MAIL_ALLOWED_DOMAINS` ile şirket alan adlarına sınırlanabilir (**üretimde önerilir**).
- Her alıcıya ayrı e-posta gider (alıcılar birbirinin adresini görmez).
- Kullanıcı başına saatte 20 gönderim, gönderim başına en fazla 20 alıcı / 50 görev.
- Kullanıcı içeriği (başlık, açıklama, not) HTML'de kaçırılır (`tests/unit/task-email-mail.test.ts`).
- Her gönderim görev geçmişine `TASK_EMAILED` olarak alıcılarıyla düşer.

### Bakıldı, değiştirilmedi

- **Davet token'ı veritabanında düz metin** (sıfırlama token'ı özet olarak saklanıyor). Yönetici
  ekranı "bağlantıyı kopyala" sunduğu için bilinçli; veritabanını okuyabilen biri bekleyen
  daveti kullanabilir. Davet 72 saat ve tek kullanımlık.
- **Hata mesajı farkı:** yabancı bir görev id'siyle işlem "Bu projeye erişiminiz yok", var
  olmayan id "Görev bulunamadı" döner; id'ler tahmin edilemez (cuid) olduğu için bırakıldı.
- **CSP**: üretimde `'unsafe-eval'` kaldırıldı; `'unsafe-inline'` Next.js için duruyor.
- **Hız sınırı bellek içi**: süreç yeniden başlarsa sayaçlar sıfırlanır (tek süreç varsayımı).
