# Güvenlik Kontrol Listesi

Yayına almadan önce yapılan denetimin sonucu. Her satırın karşılığı ya bir test ya bir
kod konumudur. **Durum** sütunu bu denetimde bulunan hâli değil, **düzeltmeden sonraki**
hâli gösterir.

| #   | Konu                               | Durum              | Nerede                                                        |
| --- | ---------------------------------- | ------------------ | ------------------------------------------------------------- |
| 1   | Rate limit — giriş                 | ✅ eklendi         | `src/server/rate-limit.ts`, `src/app/(auth)/login/actions.ts` |
| 2   | Rate limit — davet                 | ✅ eklendi         | `src/server/actions/users.ts`                                 |
| 3   | Rate limit — şifre sıfırlama       | ✅ eklendi         | `src/server/actions/password-reset.ts`                        |
| 4   | Rate limit — token deneme          | ✅ eklendi         | `invitation.ts`, `password-reset.ts`                          |
| 5   | CSRF                               | ✅ zaten korunuyor | Next.js server action Origin kontrolü + Auth.js CSRF token    |
| 6   | Dosya tipi doğrulama (magic bytes) | ✅ eklendi         | `src/server/file-signature.ts`                                |
| 7   | Path traversal                     | ✅ zaten korunuyor | `src/lib/uploads.ts` ad kalıpları                             |
| 8   | XSS (markdown)                     | ✅ zaten korunuyor | `src/lib/markdown.tsx` — ham HTML üretmez                     |
| 9   | Şifre politikası                   | ⚠️ asgari          | `src/lib/validation/users.ts` — 8-128 karakter                |
| 10  | Oturum süresi                      | ✅ 7 gün           | `src/lib/auth.config.ts`                                      |
| 11  | Güvenlik header'ları               | ✅ eklendi         | `docker/nginx/security-headers.inc`                           |
| 12  | Bilinen zafiyetli bağımlılık       | ⚠️ 4 uyarı         | aşağıda                                                       |

---

## 1-4. Rate limit

Bellek içi kayan pencere (`src/server/rate-limit.ts`). Tek instance varsayımı — uygulama
tek Node sürecinde çalışır, bu yüzden Redis gerekmez. Süreç yeniden başlarsa sayaçlar
sıfırlanır; amaç otomatik deneme saldırılarını yavaşlatmaktır.

| İşlem                          | Sınır          | Anahtar                                |
| ------------------------------ | -------------- | -------------------------------------- |
| Giriş                          | 5 dakikada 5   | e-posta **ve** IP (ikisi ayrı sayılır) |
| Şifre sıfırlama isteği         | 15 dakikada 3  | e-posta **ve** IP                      |
| Davet gönderme                 | Saatte 20      | yönetici id'si                         |
| Davet/sıfırlama token'ı deneme | 15 dakikada 10 | IP                                     |

Doğru şifreyle giriş sayacı sıfırlar. Sınır aşıldığında `log.warn("hız sınırı aşıldı")`
düşer — saldırı tespiti için.

**Test:** `tests/unit/rate-limit.test.ts` (8 test), `e2e/01-login.spec.ts`.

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

Bağlantılarda `safeHref()` yalnızca `http://`, `https://`, `mailto:` ve `/` ile başlayan
adresleri kabul eder; `javascript:` ve `data:` reddedilir.

**Test:** `tests/unit/markdown-xss.test.tsx` (12 test) — script/iframe/img-onerror
enjeksiyonu, `javascript:`/`data:`/`vbscript:` şemaları, mention adında HTML.

## 9. Şifre politikası — açık nokta

Şu an tek kural **8-128 karakter**. Karmaşıklık, yaygın parola listesi veya sızıntı
kontrolü yok. Şirket içi, yalnızca LAN/VPN'den erişilen bir uygulama için kabul
edilebilir ama güçlendirilebilir:

- En yaygın parolaların reddi (küçük gömülü liste yeterli — internet erişimi yok)
- Kullanıcının adını/e-postasını içeren parolanın reddi

Kararı sizin vermeniz gerekiyor; asgari 8 karakter bilinçli bir tercih ise dokunmadım.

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

> CSP'de `script-src` içinde `'unsafe-inline' 'unsafe-eval'` var — Next.js'in satır içi
> script'leri için gerekli. Nonce tabanlı CSP'ye geçmek ayrı bir iş; bu hâliyle bile
> harici kaynak yüklemeyi engeller.

**Test:** `scripts/test-network.sh` 4. bölüm.

## 12. Bağımlılık zafiyetleri

`npm audit` 4 yüksek uyarı veriyor, hepsi geçişli bağımlılıklardan:

| Paket                    | Uyarı                                                                              | Bizi etkiliyor mu                                                        |
| ------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `nodemailer` (8.x)       | `raw` seçeneği `disableFileAccess`/`disableUrlAccess`'i atlıyor → dosya okuma/SSRF | **Hayır** — `raw` seçeneğini hiç kullanmıyoruz (`src/lib/mail/index.ts`) |
| `deepmerge-ts`           | Özyinelemeli nesnede yığın taşması                                                 | Hayır — yalnızca prisma CLI zincirinde                                   |
| `mysql2`                 | Auth plugin downgrade, zlib bombası                                                | Hayır — MySQL kullanmıyoruz; prisma CLI ile geliyor                      |
| `@auth/core`/`next-auth` | Yukarıdaki nodemailer üzerinden                                                    | Hayır                                                                    |

**Denendi, geri alındı:** `nodemailer@10`'a yükseltme npm ağacını değiştirip
`@auth/core` çözümlemesini kırdı. `next-auth` kendi nodemailer'ını taşıdığı için
uyarı zaten tamamen kapanmıyor. Öneri: `next-auth` kararlı sürüme geçtiğinde tekrar bakın.

---

## Denetimde bulunan ve düzeltilen gizli hata

`src/server/realtime.ts`, `@auth/core/jwt`'i import ediyordu ama **`@auth/core`
`package.json`'da tanımlı değildi** — yalnızca npm'in `next-auth`'un bağımlılığını üst
seviyeye çıkarmasına (hoisting) güveniyordu. Bağımlılık ağacı değiştiğinde paket
`next-auth/node_modules/` altına indi ve derleme kırıldı.

Düzeltme: `@auth/core` doğrudan bağımlılık olarak, `next-auth`'un kullandığı sürüme
(`0.41.3`) sabitlendi.
