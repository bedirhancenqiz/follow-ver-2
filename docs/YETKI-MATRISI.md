# Yetki Matrisi

Bu doküman "kim, hangi kaynakta, hangi işlemi yapabilir" sorusunun tek kaynağıdır.
Her hücrenin karşılığı `tests/authz/` altında bir testtir.

## Roller

| Rol             | Nereden gelir                           | Kapsam     |
| --------------- | --------------------------------------- | ---------- |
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

## 2. Üyelik ve etiket

| İşlem               | OWNER                       | MEMBER | Yabancı |
| ------------------- | --------------------------- | ------ | ------- |
| Üye ekleme          | ✓                           | ✗      | **404** |
| Üye çıkarma         | ✓                           | ✗      | **404** |
| Üye rolü değiştirme | ✓                           | ✗      | **404** |
| Son OWNER'ı düşürme | ✗ (en az bir sahip kalmalı) | ✗      | **404** |
| Etiket ekleme/silme | ✓                           | ✗      | **404** |

## 3. Görev

| İşlem                          | OWNER | MEMBER | Oluşturan (MEMBER) | Yabancı | Arşivli projede |
| ------------------------------ | ----- | ------ | ------------------ | ------- | --------------- |
| Görme                          | ✓     | ✓      | ✓                  | **404** | ✓ (salt okunur) |
| Oluşturma                      | ✓     | ✓      | —                  | **404** | ✗               |
| Düzenleme                      | ✓     | ✓      | ✓                  | **404** | ✗               |
| Durum değiştirme / kanban      | ✓     | ✓      | ✓                  | **404** | ✗               |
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

| İşlem                    | Üye | Yabancı           |
| ------------------------ | --- | ----------------- |
| Kanalı görme             | ✓   | **404**           |
| Mesaj okuma              | ✓   | **404**           |
| Mesaj gönderme           | ✓   | **404**           |
| Socket odasına girme     | ✓   | ✗ (odaya alınmaz) |
| Mesajdan görev oluşturma | ✓   | **404**           |

## 7. Bildirim

| İşlem                    | Sahibi | Başkası                                   |
| ------------------------ | ------ | ----------------------------------------- |
| Listeleme                | ✓      | ✗ (yalnızca kendi kayıtları)              |
| Okundu işaretleme        | ✓      | ✗ (etkisiz — `where` içinde `userId` var) |
| Tümünü okundu işaretleme | ✓      | ✗                                         |

## 8. Yönetim

| İşlem                     | ADMIN | MEMBER |
| ------------------------- | ----- | ------ |
| Kullanıcı listesi         | ✓     | ✗      |
| Kullanıcı oluşturma       | ✓     | ✗      |
| Davet gönderme            | ✓     | ✗      |
| Rol değiştirme            | ✓     | ✗      |
| Kullanıcıyı pasife alma   | ✓     | ✗      |
| Şifre sıfırlama (başkası) | ✓     | ✗      |
| Raporlar                  | ✓     | ✗      |

## 9. Ağ ve oturum

| Durum                                      | Beklenen                                    |
| ------------------------------------------ | ------------------------------------------- |
| İzinli olmayan IP → nginx                  | 403                                         |
| İzinli olmayan IP → uygulama (`server.ts`) | 403                                         |
| İzinli olmayan IP → `src/proxy.ts`         | 403                                         |
| İzinli olmayan IP → socket.io el sıkışma   | 403                                         |
| Oturumsuz istek                            | `/login`'e yönlenir                         |
| Pasife alınan kullanıcının açık oturumu    | Bir sonraki istekte `/login?error=disabled` |

## Uygulama noktaları

Tüm kontroller `src/lib/dal.ts` üzerinden geçer:

- `requireUser()` — her istekte kullanıcıyı DB'den okur (pasif hesabın oturumu düşer)
- `requireAdmin()` — admin sayfaları
- `requireProjectMember()` — sayfalar için `notFound()` (404)
- `assertProjectMember/Owner/Writable()` — server action'lar için `AccessError`

`getProjectAccess()` React `cache()` ile sarılıdır; aynı istekte tekrar çağrılması
ek sorgu üretmez.
