# Follow — İş Takip Ekranı · Tasarım Şartnamesi

Bu belge, "Follow" iş takip ekranının **eksiksiz** tanımıdır. Amaç, tasarımın mevcut yazılıma piksel ve davranış düzeyinde aynen aktarılmasıdır.

**Gerçeğin kaynağı (öncelik sırasıyla):**
1. `reference/` — çalışan React referans uygulaması. Orijinal tasarımla otomatik karşılaştırıldı; 24 ekran görüntüsünde ve 10 adımlık etkileşim akışında fark ≤ %0,008 (yalnızca yazı kenar yumuşatması).
2. `screens/` — her ekranın aydınlık / karanlık / mobil görüntüleri (1440×900 ve 390×844).
3. `original/is-takip.dc.html` — tasarım aracının özgün dosyası (özel bir şablon biçiminde; yalnızca başvuru içindir).
4. Bu belge — kurallar, tokenlar, algoritmalar ve kabul listesi.

Bir çelişki görülürse `reference/` geçerlidir.

---

## 1. Dosya haritası

```
handoff/
├─ SPEC.md                    ← bu belge
├─ README.md                  ← Claude Code'a verilecek hazır talimat
├─ reference/
│  ├─ index.html              ← önizleme (dist/ derlenmiş hâlde gelir; doğrudan açılabilir)
│  ├─ package.json            ← npm install && npm run build
│  ├─ dist/main.js, main.css  ← derlenmiş önizleme
│  └─ src/
│     ├─ modernist.css        ← tasarım sistemi (DEĞİŞTİRMEDEN kullanın)
│     ├─ follow.css           ← ekran stilleri + tema tokenları (aydınlık/karanlık)
│     ├─ data.js              ← sabitler, renkler, örnek veri
│     ├─ logic.js             ← saf hesaplamalar (takvim yerleşimi, termin etiketleri…)
│     ├─ FollowApp.jsx        ← tüm ekranlar (tek bileşen)
│     └─ main.jsx             ← giriş noktası
├─ original/                  ← tasarım aracının özgün dosyaları
└─ screens/                   ← ekran görüntüleri
```

## 2. Tasarım dili (değişmez kurallar)

| Kural | Değer |
|---|---|
| Yazı tipi | **Archivo** 400 / 600 / 800 (Google Fonts). Başlıklar 800. |
| Köşe yuvarlama | **Hiçbir yerde yok** (`--radius-*: 0`). |
| Bölüm ayırıcıları | **2px** düz çizgi `var(--color-divider)`; satır içi ayırıcılar 1px. |
| Hizalama | Her şey sola yaslı; geniş düğmelerde bile etiket solda. |
| Boşluk ölçeği | `--space-1` 4 · `-2` 8 · `-3` 12 · `-4` 16 · `-6` 24 · `-8` 32 px |
| Dil | `<html lang="tr">` zorunlu. (Büyük harfe çevrilen metinlerde "İ" doğru çıkar: "İŞ TAKİP SİSTEMİ". Özgün tasarım dosyasında `lang` yoktu ve "SISTEMI" görünüyordu; doğrusu budur.) |
| Odak halkası | `:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px }` |
| Logo | Sol üstte **"Follow"** (Archivo 800, 20px, -0.02em), altında "İŞ TAKİP SİSTEMİ" (11px, 0.1em, büyük harf, vurgu rengi). |

## 3. Renk tokenları

Tema `.f-shell` kök öğesindeki iki nitelikle seçilir: `data-mode="light|dark"` ve `data-pal="kirmizi"`. Tüm bileşenler yalnızca CSS değişkenlerini kullanır.

### 3.1 Zemin ve nötrler

| Token | Aydınlık | Karanlık |
|---|---|---|
| `--color-bg` | `#ffffff` | `#0f0f0f` |
| `--color-surface` | `#f4f4f4` | `#1a1a1a` |
| `--color-text` | `#111111` | `#f1f1f1` |
| `--color-divider` | `#111111` %22 | `#f1f1f1` %20 |
| `--color-neutral-100…900` | `#f7f7f7 #ededed #dcdcdc #bdbdbd #9a9a9a #767676 #575757 #3a3a3a #1f1f1f` | `#161616 #1f1f1f #2c2c2c #3d3d3d #5c5c5c #808080 #a3a3a3 #c8c8c8 #ececec` |
| `.text-muted` | metin rengi %64 | metin rengi %64 |
| `color-scheme` | `light` | `dark` (tarih/seçim kutuları da koyulaşır) |

### 3.2 Vurgu: Sinyal kırmızısı

| Token | Aydınlık | Karanlık |
|---|---|---|
| `--color-accent` | **`#d92d20`** | **`#ff5f52`** |
| `--color-accent-100…900` | `#fdeceb #fbd5d2 #f6aaa4 #ee7268 #e5473a #c2231a #9f1c15 #7a1610 #4d0f0b` | `#2e1210 #451915 #6b231d #9a3027 #d94436 #ff7a6e #ff9b91 #ffc3bd #ffe3e0` |

Kullanım: birincil düğme ve seçili menü zemini = `accent` (üstündeki yazı `--color-bg`); düğme üzerine gelince = `accent-600`; görev kodları ve gecikme yazısı = `accent-700`; "Yüksek" etiketi = `accent-100` zemin + `accent-800` yazı.

Karanlık modda rampa **ters çevrilir** (100 koyu, 900 açık). Böylece aynı token iki modda da okunur kalır.

### 3.3 Mail sahibi (kişi) renkleri — takvim çubukları

Her kullanıcının sabit bir rengi vardır. `base` yazı rengi ve acil işin dolu zemini, `tint` ise normal işin zeminidir.

| Kişi | Aydınlık base / tint | Karanlık base / tint |
|---|---|---|
| u1 Elif Kaya (mavi) | `#1e40af` / `#dbeafe` | `#8fb3ff` / `#1b2744` |
| u2 Mert Doğan (turuncu) | `#9a3412` / `#ffedd5` | `#ffb085` / `#3a2216` |
| u3 Zeynep Arslan (mor) | `#6b21a8` / `#f3e8ff` | `#d3a8ff` / `#2d1d40` |
| u4 Burak Şen (camgöbeği) | `#115e59` / `#ccfbf1` | `#6fe0d2` / `#10332f` |
| u5 Ayşe Yıldız (pembe) | `#9d174d` / `#fce7f3` | `#ff9cc8` / `#3d1a2a` |
| u6 Can Özkan (zeytin) | `#3f6212` / `#ecfccb` | `#b5e07a` / `#243212` |

Gerçek uygulamada kullanıcı sayısı değişkense bu tablo bir palet dizisi olarak tutulmalı ve kullanıcıya sırayla (veya kalıcı olarak saklanan bir indeksle) atanmalıdır. Kişinin rengi oturumlar arasında **değişmemelidir**.

### 3.4 Gölgeler

Aydınlık: `sm 0 1px 2px rgba(0,0,0,.10)` · `md 0 3px 10px rgba(0,0,0,.12)` · `lg 0 12px 32px rgba(0,0,0,.18)`.
Karanlık: her birine `0 0 0 1px rgba(255,255,255,.06–.08)` ince kenar eklenir, gölgeler `rgba(0,0,0,.6–.7)` olur.

## 4. İskelet ve duyarlılık

- Masaüstü: iki sütunlu ızgara. Solda **248px** menü (`position: sticky; height: 100vh`, sağında 2px çizgi), sağda içerik.
- Sol menü sırası: logo → "Yeni görev" (birincil, tam genişlik) → gezinme (Panel, Görevler [açık görev sayısı], Takvim, Ekip, Raporlar) → en altta aydınlık/karanlık mod düğmesi → 2px çizgi → kullanıcı kartı (34px siyah kare avatar "EK", "Elif Kaya", "Yönetici").
- Etkin menü öğesi: kırmızı zemin, beyaz yazı. Görev detayı açıkken "Görevler" etkin görünür.
- **≤ 900px:** sol menü gizlenir; üstte yatay kayan sekme şeridi çıkar (5 sekme + sağda mod düğmesi). Panel istatistikleri 2 sütuna, iki sütunlu bölmeler tek sütuna, görev detayı tek sütuna iner. Ekip satırında çubuk alt satıra geçer.
- Takvim ızgarası en az **760px** genişliktedir; dar ekranda yatay kayar.

## 5. Ekranlar

Her ekran aynı başlık düzenini kullanır: küçük üst etiket (11px, büyük harf, kırmızı) + 40px başlık + altta 2px çizgi.

### 5.1 Takvim — aylık Gantt (açılış ekranı)

`screens/aydinlik-01-takvim.png`, `-02-…desen`, `-03-…rozet`, `-04-…kisi-secili`

1. **Başlık:** "İŞ AKIŞI · BAŞLANGIÇ → TERMİN" / "Eylül 2026". Sağda ‹ · Bugün · › düğmeleri. ‹ ve › bir ay geri/ileri gider (yıl geçişi dahil), "Bugün" bugünün ayına döner.
2. **Araç çubuğu:**
   - "Acil işlerin gösterimi" bölümlü seçici: **Koyu ton** (varsayılan) · **Desen + işaret** · **ACİL rozeti**.
   - ☐ Yalnızca acil işler (varsayılan kapalı).
   - ☑ Tamamlananları göster (varsayılan açık).
   - Sağda özet: "19 iş · 5 acil". Bir kişi seçiliyse başına "Mert Doğan öne çıkarıldı · " eklenir.
3. **Mail sahibi şeridi:** her kişi için bir düğme: 14px renk karesi, ad (13px/600), e-posta (11px, soluk) ve o aydaki iş sayısı (12px/800). Tıklanınca o kişi seçilir (`aria-pressed`), düğme kenarı kişinin `base` rengine, zemini `tint` rengine döner; diğer kişilerin çubukları **%15 opaklığa** iner. Aynı kişiye tekrar tıklamak seçimi kaldırır.
4. **Izgara:** Pzt…Paz başlıkları; ay, Pazartesi başlayan **hafta satırlarına** bölünür (5–6 satır). Her hafta satırı:
   - Arka plan katmanı: 7 gün hücresi (1px dikey çizgi). Ay dışı günler `neutral-200`, hafta sonu metin rengi %3, **bugün** vurgu rengi %10.
   - İçerik ızgarası: `grid-auto-rows: 26px; row-gap: 4px; padding-bottom: 10px; min-height: 126px`. 1. satır gün numaralarıdır (12px/800; bugün = kırmızı kare içinde beyaz; ay dışı = %45 opak). Çubuklar 2. satırdan başlar.
5. **Çubuk:** her iş, **başlangıç gününden termin gününe** kadar uzanır. Hafta sınırını aşan iş, her haftada ayrı bir parça olarak çizilir.
   - İçerik soldan sağa: [ACİL rozeti] [önek] `KOD · Başlık` (taşarsa "…") [sonek].
   - Önek: önceki haftadan devam ediyorsa "◂", desen modunda acilse ek olarak "⚠".
   - Sonek: termini geçmişse "⏰ ", ardından sonraki haftaya taşıyorsa "▸", taşımıyorsa kişinin baş harfleri.
   - Devam eden kenarda dış boşluk 0, diğer kenarlarda 3px.
   - Sol kenar 3px çizgi. Yazı 12px; normalde 600, acilse 800.
   - Tamamlanan iş: %50 opak + üstü çizili.
   - Üzerine gelince `filter: brightness(.94)`. İpucu (title): `KOD · Başlık ⏎ Ad <e-posta> ⏎ 31 Ağu → 2 Eyl · Acil · Devam ediyor`.
   - Tıklanınca görev detayı açılır.
6. **Acil görünüm modları:**

| Mod | Zemin | Yazı | Sol çizgi | Ek |
|---|---|---|---|---|
| Normal (acil değil) | tint | base | base | — |
| Koyu ton | **base (dolu)** | aydınlıkta #fff, karanlıkta #111 | metin rengi | yazı 800 |
| Desen + işaret | `repeating-linear-gradient(135deg, base+%18 0 6px, transparent 6px 12px)` tint üzerinde | base | base | `inset 0 0 0 2px base`, önek ⚠ |
| ACİL rozeti | tint | base | base | `inset 0 0 0 1px metin rengi`; başta siyah "ACİL" etiketi (10px/800, metin rengi zemin, zemin rengi yazı). Önceki haftadan devam eden parçada rozet yoktur. |

7. **Altta açıklama satırı** (12px, soluk): "Çubuk = başlangıç gününden termin gününe kadar · ◂ ▸ iş önceki / sonraki haftaya taşıyor · Üstü çizili, soluk = tamamlandı · ⏰ = termini geçti · Bir kişiye tıklayınca yalnız onun işleri öne çıkar".

**Yerleşim algoritması** (`logic.js › buildMonth`):
```
haftaBaşı = ayın 1'inden geriye ilk Pazartesi
her hafta [ws, ws+6]:
  görünenİşler = iptal hariç, (tamamlananlar gizliyse DONE hariç), (yalnız acilse URGENT)
  parçalar = [start, due] aralığı haftayla kesişen işler
  sırala: başlangıca göre artan; eşitse süresi uzun olan önce
  şeritSonları = []
  her parça için: a = max(start, ws), b = min(due, we)
     şerit = şeritSonları içinde sonu < a olan İLK şerit; yoksa yeni şerit
     sütun = gün(a - ws) + 1, genişlik = gün(b - a) + 1, satır = şerit + 2
     solaDevam = start < ws, sağaDevam = due > we
ayınİşleri (sayımlar için) = iptal hariç, due ≥ ayın 1'i VE start ≤ ayın sonu
```
Tarihler UTC gece yarısı olarak hesaplanır (saat dilimi kaymasını önlemek için).

### 5.2 Panel
`screens/*-05-panel.png`
- Başlık "GENEL BAKIŞ / Panel"; sağda "2 Eylül 2026, Çarşamba" ve "Ürün & Operasyon ekibi — 6 kişi" (13px, soluk, sağa yaslı).
- 4 istatistik hücresi (48px/800 sayı): **Açık görev** (DONE ve CANCELLED dışındakiler), **Bugün teslim** (açık ve termini bugün), **Gecikmiş** (açık ve termini geçmiş; sıfırdan büyükse sayı kırmızı), **Bu hafta biten** (DONE sayısı).
- Sol (1.4fr): "Bana atanan görevler" (+ "Tümü →" bağlantısı). Açık görevlerden bana atanan VEYA acil VEYA terminine ≤3 gün kalanlardan ilk 6'sı. Satır: kod · başlık · öncelik etiketi · termin etiketi. Altında "Proje ilerlemesi": proje başına "x / y tamamlandı" ve 10px'lik ilerleme çubuğu.
- Sağ (1fr): "Son hareketler" akışı (28px gri avatar, **ad** + eylem, altında zaman).

### 5.3 Görevler
`screens/*-06-gorevler.png` (Pano, varsayılan), `*-07-gorevler-liste.png`
- Üst etiket filtre özetidir: "Mobil Uygulama · Acil — 3 görev" veya yalnızca "24 görev".
- Sağda **Liste / Pano** seçici (varsayılan **Pano**).
- Filtre çubuğu: Ara (başlık veya kod içinde, Türkçe küçük harf duyarsız), Proje, Atanan, Öncelik, "Filtreleri temizle".
- **Liste:** tablo; sütunlar Kod 78 · Görev · Proje 150 · Durum 170 (satır içi seçim kutusu, değişince anında kaydeder) · Öncelik 100 · Atanan 150 · Termin 110 (px). Sonuç yoksa "Bu filtrelerle görev yok."
- **Pano:** 4 sütun (Yapılacak, Devam ediyor, İncelemede, Tamamlandı; en az 220px, yatay kayar). Kart: sol kenarda 3px öncelik çizgisi (Acil = accent, Yüksek = accent-400, Orta = neutral-400, Düşük = neutral-300), kod + öncelik etiketi, başlık (14px/800), 22px avatar + ad ve kısa termin ("2 Eyl"). Kartlar **sürükle-bırak** ile sütunlar arasında taşınır: sürüklenen kart %40 opak, üzerine gelinen sütun accent %8 zemin. Her sütunun altında kesikli çizgili "Kartı buraya sürükle".
- Öncelik etiketleri: Acil = `tag-outline` (kırmızı çerçeve), Yüksek = `tag-accent`, Orta/Düşük = `tag-neutral`.
- Termin etiketi: DONE → "bitti"; 0 → "bugün"; 1 → "yarın"; <0 → "N gün gecikme"; aksi hâlde "N gün kaldı". Gecikmiş ve bugün olanlar `accent-700`, diğerleri metin rengi %55.

### 5.4 Görev detayı
`screens/*-08-gorev-detay.png`
- Üst şerit: "← Görevler" düğmesi · kod · sağda proje adı.
- Sol: 34px başlık, açıklama (15px, en fazla 62ch), etiketler (`tag-outline`), 2px çizgi, "Yorumlar (n)", yorum listesi (32px siyah avatar), yorum yazma alanı + "Gönder". Boş yorum gönderilmez.
- Sağ (300px): **Durum** (5 düğmelik dikey liste; seçili olan kırmızı), Öncelik, Atanan, **Başlangıç**, **Termin** (tarih), 2px çizgi, "Oluşturan / Oluşturma / Ek dosya". Her değişiklik anında kaydedilir.

### 5.5 Ekip
`screens/*-09-ekip.png`
- Satır: 40px avatar + ad + unvan · yük çubuğu (14px; parçalar sırayla Devam = accent, İncelemede = accent-300, Yapılacak = neutral-500, Tamamlanan = neutral-300; oranlar kişinin toplamına göre) + sayılar · sağda **kapasite %** (26px/800; aktif = Yapılacak + Devam + İncelemede; kapasite = 6 görev; %75'i aşarsa kırmızı; en fazla %100).

### 5.6 Raporlar
`screens/*-10-raporlar.png`
- Sol: "Haftalık tamamlanan görev" sütun grafiği (200px yükseklik; son hafta kırmızı, diğerleri neutral-500; üstte sayı, altta tarih).
- Sağ: "Durum dağılımı" yatay çubuklar (16px; Devam = accent, İncelemede = accent-300, Tamamlandı = neutral-400, diğerleri neutral-600).
- Alt: "Proje bazında" tablosu: Proje, Kod, Toplam, Açık, Gecikmiş (sıfırdan büyükse accent-700), Tamamlanma (%50 ve üstü `tag-accent`, altı `tag-neutral`).

### 5.7 Yeni görev penceresi
`screens/*-11-yeni-gorev.png`
- 560px pencere, arka planı siyah %55. Alanlar: Başlık, Açıklama, ve iki sütunlu ızgarada Proje, Atanan, Öncelik, Başlangıç, Termin. Düğmeler: "Vazgeç" (ikincil), "Görevi oluştur" (birincil).
- Arka plana tıklamak pencereyi kapatır.
- Oluşturunca: başlık boşsa "Adsız görev" olur; numara projedeki en büyük numara + 1; durum TODO; başlangıç terminden sonraysa başlangıç = termin; ekran Görevler'e geçer.

## 6. Veri modeli

```ts
type Status   = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE' | 'CANCELLED';
type Priority = 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
interface User    { id; name; ini /* baş harfler */; title; email /* mail sahibi */ }
interface Project { id; key /* "SAT" */; name }
interface Comment { ini; who; when; body }
interface Task {
  id; num;               // kod = project.key + '-' + num  → "SAT-42"
  projectId; title; desc; tags: string[];
  status: Status; priority: Priority;
  assigneeId;            // mail sahibi → takvim rengi
  start: 'YYYY-MM-DD';   // YENİ ALAN: takvim çubuğunun başı (yoksa due kullanılır)
  due:   'YYYY-MM-DD';   // termin: çubuğun sonu
  created; createdBy; files: number; comments: Comment[];
}
```
Türkçe etiketler: Yapılacak · Devam ediyor · İncelemede · Tamamlandı · İptal / Acil · Yüksek · Orta · Düşük.
İptal edilen işler takvimde ve sayımlarda gösterilmez (Raporlar'daki durum dağılımı hariç).

## 7. Durum ve tercihler

| Durum | Varsayılan |
|---|---|
| Açılış ekranı | Takvim |
| Görevler görünümü | Pano |
| Tema | İşletim sisteminin tercihi (`prefers-color-scheme`); menüdeki düğmeyle değişir. Kalıcı olması isteniyorsa kullanıcı ayarına kaydedilmelidir. |
| Acil gösterimi | Koyu ton |
| Takvim ayı | Bugünün ayı |

Mod düğmesinin etiketi ve simgesi: aydınlıkta ay simgesi + "Karanlık mod", karanlıkta güneş simgesi + "Aydınlık mod".

## 8. Tasarımda sabit yazılmış, gerçek uygulamada bağlanması gerekenler

- `TODAY = '2026-09-02'` → gerçek tarih. Panel başlığındaki tarih metni de buna göre üretilmeli.
- "Bugün" düğmesi bugünün ayına dönmeli.
- Oturumdaki kullanıcı (`ME = 'u1'`, "Elif Kaya / Yönetici") → giriş yapan kullanıcı.
- "Son hareketler" ve "Haftalık tamamlanan görev" örnek veridir → gerçek kayıtlardan üretilmeli.
- "Bu hafta biten" tasarımda tüm DONE işleri sayıyor → bu haftaya göre filtrelenmeli.
- Kapasite (6) bir ayardır.

## 9. Kabul kontrol listesi

Aktarım bitince aşağıdakilerin **hepsi** doğrulanmalıdır. En iyi yöntem: aynı veriyle `screens/` görüntülerini yan yana karşılaştırmak.

- [ ] Sol üstte "Follow", altında "İŞ TAKİP SİSTEMİ" (noktalı İ'lerle).
- [ ] Beyaz zemin, #111 yazı, Archivo yazı tipi; hiçbir köşe yuvarlak değil; bölüm çizgileri 2px.
- [ ] Vurgu rengi #d92d20 (karanlıkta #ff5f52); seçili menü, birincil düğme, sekmeler bu renkte.
- [ ] Karanlık mod düğmesi tüm ekranları (tarih ve seçim kutuları dahil) koyulaştırıyor; kişi renkleri karanlık tablosuna geçiyor.
- [ ] Takvim açılışta Eylül'ü (bugünün ayını) Pazartesi başlayan haftalarla gösteriyor; bugün kırmızı kare.
- [ ] Çubuklar başlangıç→termin arasında; hafta aşımında ◂ ▸; çakışmalar şeritlere diziliyor (`screens/aydinlik-01-takvim.png` ile aynı yerleşim).
- [ ] 6 kişinin rengi tablodaki gibi; mail sahibi şeridi ad, e-posta ve sayı gösteriyor; tıklayınca diğerleri %15'e iniyor.
- [ ] Üç acil modu tablodaki gibi; "Yalnızca acil" ve "Tamamlananları göster" çalışıyor; özet sayısı doğru (Eylül: 19 iş · 5 acil).
- [ ] ⏰ yalnızca termini geçmiş açık işlerde; tamamlananlar soluk ve üstü çizili.
- [ ] Çubuğa tıklamak detayı açıyor; detayda Başlangıç ve Termin alanları var ve takvimi güncelliyor.
- [ ] Pano sürükle-bırak çalışıyor; liste satırındaki durum seçimi kaydediyor; filtreler ve özet doğru.
- [ ] Yeni görev penceresinde Başlangıç alanı var; oluşturulan görev takvimde görünüyor.
- [ ] 900px altında sol menü gizleniyor, üst sekme şeridi çıkıyor; takvim yatay kayıyor.
- [ ] Panel, Ekip ve Raporlar ekran görüntüleriyle aynı.
