# Follow — Claude Code teslim paketi

Bu klasör, "Follow" iş takip ekranı tasarımının yazılımınıza **eksiksiz** aktarılması için gereken her şeyi içerir.

| Klasör / dosya | Ne işe yarar |
|---|---|
| `SPEC.md` | Tasarımın tam şartnamesi: renk tokenları, kurallar, ekranlar, takvim algoritması, veri modeli, kabul listesi |
| `reference/` | Tasarımın **çalışan birebir kopyası** (React). Orijinalle otomatik olarak karşılaştırıldı; görsel ve davranış olarak aynı |
| `screens/` | Her ekranın aydınlık, karanlık ve mobil görüntüleri (`etkilesim-*` dosyaları adım adım etkileşimleri gösterir) |
| `original/` | Tasarım aracının özgün dosyaları (yalnızca başvuru için) |

Önizleme: `reference/index.html` dosyasını tarayıcıda açın (internet yalnızca yazı tipi için gerekir).

---

## Nasıl kullanılır

1. Bu `handoff` klasörünü projenizin içine kopyalayın, örneğin `docs/follow-handoff/`.
2. Projenizde Claude Code'u açın.
3. Aşağıdaki talimatı olduğu gibi yapıştırın. Köşeli parantezli yeri kendi yolunuzla değiştirin.

### Claude Code'a verilecek talimat

```text
docs/follow-handoff/ klasöründe "Follow" iş takip ekranının teslim paketi var.
Bu tasarımı mevcut yazılımımıza EKSİKSİZ ve BİREBİR aktarmanı istiyorum.

Önce şunları oku:
- docs/follow-handoff/SPEC.md (tamamını)
- docs/follow-handoff/reference/src/ altındaki tüm dosyalar
  (FollowApp.jsx, logic.js, data.js, follow.css, modernist.css)
- docs/follow-handoff/screens/ altındaki ekran görüntüleri

Sonra:
1. Projemizin altyapısını incele (framework, stil yöntemi, mevcut görev
   modeli ve API). Bana kısa bir eşleme planı sun: hangi tasarım parçası
   hangi dosyaya/bileşene gidecek, veri modelinde neler değişecek
   (ör. görevlere "start" alanı, kullanıcılara e-posta ve renk). Planı
   onaylamamı bekle.
2. Onaydan sonra uygula. Kurallar:
   - Görsel değerler (renkler, boşluklar, yazı boyutları, çizgi kalınlıkları,
     köşe yuvarlamasının olmaması) SPEC.md ve follow.css ile birebir aynı olacak.
     Kendi tahminini kullanma; değeri dosyadan al.
   - modernist.css ve follow.css'teki token isimlerini (--color-*, --space-*)
     koru. Projede başka bir stil sistemi varsa tokenları oraya aynen taşı.
   - Takvim yerleşimi logic.js içindeki buildMonth algoritmasıyla aynı sonucu
     vermeli. Bu fonksiyonları doğrudan taşı ve birim testi yaz.
   - Aydınlık/karanlık mod, üç acil gösterimi, mail sahibi renkleri, mobil
     görünüm (≤900px) dahil hiçbir özelliği atlama.
   - <html lang="tr"> olsun.
   - SPEC.md bölüm 8'deki sabit değerleri gerçek veriye bağla.
3. Bitince SPEC.md bölüm 9'daki kabul listesini tek tek doğrula. Mümkünse
   uygulamayı çalıştırıp her ekranın görüntüsünü al ve screens/ altındaki
   karşılığıyla yan yana karşılaştır. Farkları listele ve düzelt.
```

---

## İpuçları

- **Altyapınız React ise:** `reference/src` neredeyse olduğu gibi kullanılabilir. Claude Code'un asıl işi veriyi API'nize bağlamak olur.
- **Başka bir altyapıysa (Vue, Angular, Blazor, Razor, Laravel…):** `logic.js` saf JavaScript'tir ve çoğu yere doğrudan taşınır. `follow.css` sınıf tabanlıdır ve her yerde çalışır. Yalnızca `FollowApp.jsx` içindeki işaretleme kendi şablon diline çevrilir.
- **Büyük bir değişiklikse** Claude Code'dan ekran ekran ilerlemesini isteyin: önce tema ve iskelet, sonra Takvim, sonra diğer ekranlar. Her adımda ekran görüntüsüyle karşılaştırın.
- Paketteki kişi, proje ve görevler **örnek veridir**. Gerçek veriyle aynı görünüm elde edilmeli; birebir aynı içerik değil.
