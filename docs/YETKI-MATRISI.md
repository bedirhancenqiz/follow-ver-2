# Yetki Matrisi

Bu doküman "kim, hangi kaynakta, hangi işlemi yapabilir" sorusunun tek kaynağıdır.
Her hücrenin karşılığı `tests/authz/` altında bir testtir.

## Roller

| Rol             | Nereden gelir                           | Kapsam     |
| --------------- | --------------------------------------- | ---------- |
| `SUPER_ADMIN`   | `User.role = SUPER_ADMIN`               | Tüm sistem |
| `ADMIN`         | `User.role = ADMIN`                     | Tüm sistem |
| `MEMBER`        | `User.role = MEMBER`                    | Tüm sistem |
| Proje `OWNER`   | `ProjectMember.role = OWNER`            | Tek proje  |
| Proje `MEMBER`  | `ProjectMember.role = MEMBER`           | Tek proje  |
| **Yabancı**     | O projede `ProjectMember` kaydı **yok** | Tek proje  |
| Pasif kullanıcı | `User.isActive = false`                 | Tüm sistem |

Kısaltmalar: **✓** izinli · **✗** reddedilir · **404** kaynak yokmuş gibi davranılır
(varlığı sızmasın diye) · **—** ilgisiz.

> **Temel kural:** Yabancı için proje ve altındaki _her şey_ 404'tür. "Yetkiniz yok"
> demek bile projenin var olduğunu sızdırır.

## 1. Proje

| İşlem                        | ADMIN               | OWNER | MEMBER | Yabancı         | Pasif            |
| ---------------------------- | ------------------- | ----- | ------ | --------------- | ---------------- |
| Listede görme                | üyesi olduğu        | ✓     | ✓      | ✗ (listede yok) | ✗ (oturum düşer) |
| Detay sayfası                | üyeyse ✓            | ✓     | ✓      | **404**         | ✗                |
| Oluşturma                    | ✓                   | —     | ✗      | ✗               | ✗                |
| Ad/açıklama düzenleme        | üyeyse ve OWNER ise | ✓     | ✗      | **404**         | ✗                |
| Arşivleme / arşivden çıkarma | OWNER ise           | ✓     | ✗      | **404**         | ✗                |
| Silme                        | OWNER ise           | ✓     | ✗      | **404**         | ✗                |

> Not: Sistem `ADMIN`'i olmak, üyesi olmadığı projeye erişim **vermez**.
> `getProjectAccess()` üyelik kaydı arar; admin'e ayrıcalık tanımaz.

## 2. Üyelik

| İşlem               | OWNER                       | MEMBER | Yabancı |
| ------------------- | --------------------------- | ------ | ------- |
| Üye ekleme          | ✓                           | ✗      | **404** |
| Üye çıkarma         | ✓                           | ✗      | **404** |
| Üye rolü değiştirme | ✓                           | ✗      | **404** |
| Son OWNER'ı düşürme | ✗ (en az bir sahip kalmalı) | ✗      | **404** |

Proje etiketleri (`Tag`) arayüzden kaldırıldı; atama birimlerle yapılır (bölüm Birimler).
Tablolar veritabanında durur, mevcut etiketler görev düzenlemesinde korunur.

## 3. Görev

| İşlem                          | OWNER | MEMBER | Oluşturan (MEMBER) | Yabancı | Arşivli projede |
| ------------------------------ | ----- | ------ | ------------------ | ------- | --------------- |
| Görme                          | ✓     | ✓      | ✓                  | **404** | ✓ (salt okunur) |
| Oluşturma                      | ✓     | ✓      | —                  | **404** | ✗               |
| Düzenleme                      | ✓     | ✓      | ✓                  | **404** | ✗               |
| Durum değiştirme / kanban      | ✓     | ✓      | ✓                  | **404** | ✗               |
| Başlangıç / termin değiştirme  | ✓     | ✓      | ✓                  | **404** | ✗               |
| E-posta olarak gönderme        | ✓     | ✓      | ✓                  | **404** | ✓ (okuma)       |
| Silme                          | ✓     | ✗      | ✓                  | **404** | ✗               |
| Başka projeye ait id ile işlem | ✗     | ✗      | ✗                  | ✗       | ✗               |
| Atanan olarak proje dışı kişi  | ✗     | ✗      | ✗                  | —       | ✗               |

## 4. Yorum

| İşlem     | Sahibi | ADMIN    | OWNER | Diğer üye | Yabancı |
| --------- | ------ | -------- | ----- | --------- | ------- |
| Görme     | ✓      | üyeyse ✓ | ✓     | ✓         | **404** |
| Ekleme    | ✓      | üyeyse ✓ | ✓     | ✓         | **404** |
| Düzenleme | ✓      | ✓        | ✗     | ✗         | **404** |
| Silme     | ✓      | ✓        | ✗     | ✗         | **404** |

## 5. Dosya eki

| İşlem                      | Yükleyen    | Yorum sahibi | OWNER | ADMIN    | Diğer üye | Yabancı |
| -------------------------- | ----------- | ------------ | ----- | -------- | --------- | ------- |
| İndirme (`/api/files/:id`) | ✓           | ✓            | ✓     | üyeyse ✓ | ✓         | **404** |
| Yükleme                    | ✓ (üye ise) | —            | ✓     | ✓        | ✓         | **404** |
| Silme                      | ✓           | ✓            | ✓     | ✓        | ✗         | **404** |

## 6. Sohbet

| İşlem                    | Gönderen | ADMIN (üyeyse) | Diğer üye | Yabancı           | Arşivli projede |
| ------------------------ | -------- | -------------- | --------- | ----------------- | --------------- |
| Kanalı görme             | ✓        | ✓              | ✓         | **404**           | ✓               |
| Mesaj okuma              | ✓        | ✓              | ✓         | **404**           | ✓               |
| Mesaj gönderme           | ✓        | ✓              | ✓         | **404**           | ✗               |
| Mesaj silme              | ✓        | ✓              | ✗         | erişim yok        | ✗               |
| Socket odasına girme     | ✓        | ✓              | ✓         | ✗ (odaya alınmaz) | ✓               |
| Mesajdan görev oluşturma | ✓        | ✓              | ✓         | **404**           | ✗               |

Silme yumuşaktır (`ChannelMessage.deletedAt`): satır kalır, gövde boşaltılır, ek dosyalar
diskten silinir ve mesaj listede görünmez. Testler: `tests/authz/chat-delete.test.ts`.

## 7. Bildirim

| İşlem                    | Sahibi | Başkası                                   |
| ------------------------ | ------ | ----------------------------------------- |
| Listeleme                | ✓      | ✗ (yalnızca kendi kayıtları)              |
| Okundu işaretleme        | ✓      | ✗ (etkisiz — `where` içinde `userId` var) |
| Tümünü okundu işaretleme | ✓      | ✗                                         |

## 8. Yönetim

| İşlem                              | SUPER_ADMIN | ADMIN | MEMBER |
| ---------------------------------- | ----------- | ----- | ------ |
| Kullanıcı listesi                  | ✓           | ✓     | ✗      |
| Kullanıcı oluşturma                | ✓           | ✓     | ✗      |
| Davet gönderme                     | ✓           | ✓     | ✗      |
| Rol değiştirme                     | ✓           | ✓     | ✗      |
| `SUPER_ADMIN` rolü verme           | ✓           | ✗     | ✗      |
| Süper yönetici hesabını değiştirme | ✓           | ✗     | ✗      |
| Kullanıcıyı pasife alma            | ✓           | ✓     | ✗      |
| Kullanıcı silme                    | ✓           | ✓     | ✗      |
| Şifre sıfırlama (başkası)          | ✓           | ✓     | ✗      |
| SMTP / e-posta şablonları          | ✓           | ✗     | ✗      |
| Raporlar                           | ✓           | ✓     | ✗      |
| Birim oluşturma/düzenleme/silme    | ✓           | ✓     | ✗      |
| Kullanıcıyı birime atama/çıkarma   | ✓           | ✓     | ✗      |

### Kullanıcı silme

Yönetici kendini ve son aktif yöneticiyi silemez. Silinen hesabın satırı veritabanında kalır
(`User.deletedAt`), çünkü yorumlar, mesajlar, oluşturduğu görevler ve geçmiş kayıtları ona
bağlıdır; adı bu kayıtlarda görünmeye devam eder. Hesap kalıcı olarak kapanır: giriş yapamaz,
hiçbir listede görünmez, yeniden aktifleştirilemez. E-posta adresi serbest kalır (aynı adres
yeniden davet edilebilir). Proje/birim/kanal üyelikleri ve bildirimleri silinir, üzerindeki
görevler "Atanmamış" olur. Tek sahibi olduğu projeler silen yöneticiye (OWNER olarak) devredilir.

Testler: `tests/authz/user-delete.test.ts`.

### Birimler

Birim (`Team`) sistem genelidir ve yalnızca ADMIN tarafından yönetilir. `/admin/teams` birim
oluşturma/düzenleme/silme ve **birime kullanıcı atama** (`setTeamMembersAction`) içindir.
Aynı üyelik `/admin/users` sayfasından da belirlenir: davet ve doğrudan oluşturma formlarında
birim seçilir, mevcut kullanıcının birimleri satırından düzenlenir (`setUserTeamsAction`).
Davette seçilen birimler `Invitation.teamIds` içinde saklanır ve davetli kayıt olunca eklenir;
o arada silinen birim atlanır. ADMIN, süper yönetici hesabının birim üyeliğini değiştiremez.
Birim **adları** herkese görünür (görev formu ve filtrelerde seçilir); **üye listesi** yalnızca
yönetici ekranlarındadır.

| İşlem                              | Kural                                                                |
| ---------------------------------- | -------------------------------------------------------------------- |
| Göreve birim atama / kaldırma      | Görevi düzenleyebilen her proje üyesi (bölüm 3), arşivli projede ✗   |
| Birime atanınca bildirim + e-posta | Birimin **aktif ve projeye üye** kişileri; projeye üye olmayan almaz |
| Birim üyesinin görevi görmesi      | Yalnızca projenin üyesiyse — birim üyeliği proje erişimi **vermez**  |
| Var olmayan birim id'si            | Reddedilir                                                           |

Testler: `tests/authz/teams.test.ts`.

## 9. Ağ ve oturum

| Durum                                       | Beklenen                                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------------------- |
| İzinli olmayan IP → nginx                   | 403                                                                                          |
| İzinli olmayan IP → uygulama (`server.ts`)  | 403                                                                                          |
| İzinli olmayan IP → `src/proxy.ts`          | 403                                                                                          |
| İzinli olmayan IP → socket.io el sıkışma    | 403                                                                                          |
| Oturumsuz istek                             | `/login`'e yönlenir                                                                          |
| TOTP kurulmamış oturum                      | `/setup-2fa`'ya yönlenir; uygulama kapalı                                                    |
| Pasife alınan kullanıcının açık oturumu     | Bir sonraki istekte `/login?error=disabled`                                                  |
| Şifresi değişen kullanıcının eski oturumu   | Bir sonraki istekte `/login?error=session` (şifreyi değiştiren oturum JWT yenilenerek kalır) |
| Pasif / şifresi değişen kullanıcının soketi | Hemen kapatılır                                                                              |
| Projeden çıkarılan üyenin soketi            | Proje odasından hemen çıkarılır                                                              |
| Üretimde `ALLOWED_NETWORKS` boş             | Uygulama başlamaz                                                                            |

> **E-posta ile gönderme (8B):** alıcı olarak yalnızca projenin **aktif üyeleri** seçilebilir;
> serbest adresler `MAIL_ALLOWED_DOMAINS` tanımlıysa o alan adlarıyla sınırlıdır. Toplu gönderimde
> tüm görevler aynı projeden olmalıdır (başka projenin id'si karıştırılırsa istek reddedilir).
> Kullanıcı başına saatte 20 gönderim, gönderim başına en fazla 20 alıcı ve 50 görev.
> Testler: `tests/authz/task-email.test.ts`.

## 10. Proje-üstü sayfalar

`/` (Panel), `/tasks`, `/calendar` ve `/team` tek projeye bağlı değildir. Kapsam
`loadMemberProjectIds()` ile kurulur: kullanıcının **arşivlenmemiş üyelik projeleri**.

| Sayfa / veri                           | Üye olduğu projeler | Üye olmadığı proje                     |
| -------------------------------------- | ------------------- | -------------------------------------- |
| `/tasks` görev listesi / pano          | ✓                   | ✗ (listede yok)                        |
| `/tasks?project=<id>` filtresi         | ✓ (daraltır)        | ✗ (boş sonuç; kapsamı genişletemez)    |
| `/tasks` panosunda durum değiştirme    | ✓                   | ✗ (`setTaskStatusAction` → bölüm 3)    |
| `/calendar` görevleri ve kişi şeridi   | ✓                   | ✗                                      |
| `/team` yük dağılımı (MEMBER)          | ✓                   | ✗                                      |
| `/team` yük dağılımı (ADMIN)           | ✓                   | ✓ **yalnızca sayılar** (aşağıdaki not) |
| Panel istatistikleri ve son hareketler | ✓                   | ✗                                      |

> **ADMIN istisnası:** `/team` ve `/admin/reports` sistem yöneticisine arşivlenmemiş **tüm**
> projelerin toplu sayılarını (kişi başı / proje başı görev adetleri) gösterir. Görev başlığı,
> açıklaması, yorumu veya dosyası gösterilmez; içerik için üyelik şartı (bölüm 1) geçerlidir.

## Uygulama noktaları

Tüm kontroller `src/lib/dal.ts` üzerinden geçer:

- `requireUser()` — her istekte kullanıcıyı DB'den okur (pasif hesabın oturumu düşer)
- `requireAdmin()` — admin sayfaları (`ADMIN` ve `SUPER_ADMIN`)
- `requireSuperAdmin()` — SMTP ve e-posta şablonları
- `requireProjectMember()` — sayfalar için `notFound()` (404)
- `assertProjectMember/Owner/Writable()` — server action'lar için `AccessError`

`getProjectAccess()` React `cache()` ile sarılıdır; aynı istekte tekrar çağrılması
ek sorgu üretmez.
