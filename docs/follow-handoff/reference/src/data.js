// Follow — sabitler ve örnek veri. Gerçek uygulamada bu veri API'den gelir;
// alan adları ve değer kümeleri (STATUS / PRIORITY anahtarları) korunmalıdır.

export const USERS = [
  { id: 'u1', name: 'Elif Kaya', ini: 'EK', title: 'Ürün yöneticisi', email: 'elif.kaya@sirket.com.tr' },
  { id: 'u2', name: 'Mert Doğan', ini: 'MD', title: 'Kıdemli geliştirici', email: 'mert.dogan@sirket.com.tr' },
  { id: 'u3', name: 'Zeynep Arslan', ini: 'ZA', title: 'Arayüz tasarımcısı', email: 'zeynep.arslan@sirket.com.tr' },
  { id: 'u4', name: 'Burak Şen', ini: 'BŞ', title: 'Geliştirici', email: 'burak.sen@sirket.com.tr' },
  { id: 'u5', name: 'Ayşe Yıldız', ini: 'AY', title: 'Test uzmanı', email: 'ayse.yildiz@sirket.com.tr' },
  { id: 'u6', name: 'Can Özkan', ini: 'CÖ', title: 'Operasyon', email: 'can.ozkan@sirket.com.tr' },
];

// Her mail sahibine bir renk.
// light: base = koyu ton (yazı rengi ve acil işin dolu zemini), tint = açık zemin (normal iş)
// dark:  base = parlak ton (yazı ve acil zemin),               tint = koyu zemin
export const OWNER_COLORS = {
  u1: { light: { base: '#1e40af', tint: '#dbeafe' }, dark: { base: '#8fb3ff', tint: '#1b2744' } }, // mavi
  u2: { light: { base: '#9a3412', tint: '#ffedd5' }, dark: { base: '#ffb085', tint: '#3a2216' } }, // turuncu
  u3: { light: { base: '#6b21a8', tint: '#f3e8ff' }, dark: { base: '#d3a8ff', tint: '#2d1d40' } }, // mor
  u4: { light: { base: '#115e59', tint: '#ccfbf1' }, dark: { base: '#6fe0d2', tint: '#10332f' } }, // camgöbeği
  u5: { light: { base: '#9d174d', tint: '#fce7f3' }, dark: { base: '#ff9cc8', tint: '#3d1a2a' } }, // pembe
  u6: { light: { base: '#3f6212', tint: '#ecfccb' }, dark: { base: '#b5e07a', tint: '#243212' } }, // zeytin
};

export const PROJECTS = [
  { id: 'p1', key: 'SAT', name: 'Satış Portalı' },
  { id: 'p2', key: 'MOB', name: 'Mobil Uygulama' },
  { id: 'p3', key: 'ALT', name: 'Altyapı Yenileme' },
  { id: 'p4', key: 'DST', name: 'Destek Masası' },
];

export const STATUS = {
  TODO: 'Yapılacak', IN_PROGRESS: 'Devam ediyor', IN_REVIEW: 'İncelemede',
  DONE: 'Tamamlandı', CANCELLED: 'İptal',
};
export const PRIO = { URGENT: 'Acil', HIGH: 'Yüksek', MEDIUM: 'Orta', LOW: 'Düşük' };
export const PRIO_CLASS = { URGENT: 'tag-outline', HIGH: 'tag-accent', MEDIUM: 'tag-neutral', LOW: 'tag-neutral' };
export const PRIO_BAR = {
  URGENT: 'var(--color-accent)', HIGH: 'var(--color-accent-400)',
  MEDIUM: 'var(--color-neutral-400)', LOW: 'var(--color-neutral-300)',
};

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const AY_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

// Tasarımdaki "bugün". Gerçek uygulamada new Date() kullanın.
export const TODAY = '2026-09-02';
// Oturum açan kullanıcı (Panel > "Bana atanan görevler" ve yorum yazarı)
export const ME = 'u1';

const T = (id, num, p, title, status, priority, a, start, due, desc, tags) => ({
  id, num, projectId: p, title, status, priority, assigneeId: a, start, due, desc, tags,
  created: '24 Ağu 2026', createdBy: 'u1', files: 0, comments: [],
});

export const SEED = [
  T('t1', 42, 'p1', 'Teklif ekranında indirim alanı eklenecek', 'IN_PROGRESS', 'URGENT', 'u2', '2026-08-31', '2026-09-02', 'Satış temsilcisi teklif kalemine satır bazında indirim girebilmeli. Toplam yeniden hesaplanmalı, onay eşiği %15.', ['satış', 'form']),
  T('t2', 43, 'p1', 'PDF teklif çıktısında logo bozuluyor', 'TODO', 'HIGH', 'u4', '2026-09-01', '2026-09-03', 'Yatay logolarda oran korunmuyor; çıktı motorunda ölçekleme düzeltilecek.', ['hata']),
  T('t3', 44, 'p1', 'Müşteri arama alanına geçmiş sorgular', 'IN_REVIEW', 'MEDIUM', 'u3', '2026-09-02', '2026-09-08', 'Son 5 arama yerel olarak saklanacak ve öneri olarak gösterilecek.', ['ux']),
  T('t4', 45, 'p1', 'Fiyat listesi içe aktarma (Excel)', 'DONE', 'HIGH', 'u2', '2026-08-24', '2026-08-28', 'Şablonlu Excel yükleme, hatalı satır raporu ile birlikte.', ['entegrasyon']),
  T('t5', 12, 'p2', 'Bildirim izinleri onboarding akışı', 'TODO', 'MEDIUM', 'u3', '2026-09-07', '2026-09-10', 'İzin isteği ikinci açılışta ve bağlamla birlikte gösterilecek.', ['mobil', 'ux']),
  T('t6', 13, 'p2', 'Çevrimdışı görev kuyruğu', 'IN_PROGRESS', 'HIGH', 'u4', '2026-09-03', '2026-09-11', 'Bağlantı yokken yapılan durum değişiklikleri kuyruğa alınıp sonra gönderilecek.', ['mobil']),
  T('t7', 14, 'p2', 'iOS 18 takvim widget hatası', 'TODO', 'URGENT', 'u2', '2026-08-28', '2026-09-01', 'Widget boş dönüyor; tarih formatı yerelleştirmesi kaynaklı.', ['hata', 'ios']),
  T('t8', 15, 'p2', 'Görev kartında fotoğraf eki', 'IN_REVIEW', 'MEDIUM', 'u5', '2026-09-09', '2026-09-15', 'Kameradan çekilen fotoğraf sıkıştırılıp göreve eklenecek.', ['mobil']),
  T('t9', 16, 'p2', 'Uygulama açılış süresi ölçümü', 'DONE', 'LOW', 'u6', '2026-08-20', '2026-08-26', 'Soğuk açılış metriği raporlamaya bağlandı.', ['performans']),
  T('t10', 7, 'p3', 'Veritabanı yedek testleri', 'IN_PROGRESS', 'URGENT', 'u6', '2026-09-01', '2026-09-04', 'Haftalık geri yükleme provası ve süre ölçümü.', ['altyapı']),
  T('t11', 8, 'p3', 'Docker imajlarını küçültme', 'TODO', 'LOW', 'u4', '2026-09-14', '2026-09-18', 'Çok aşamalı derleme ile imaj boyutu yarıya indirilecek.', ['altyapı']),
  T('t12', 9, 'p3', 'Log toplama merkezileştirme', 'IN_REVIEW', 'HIGH', 'u2', '2026-09-03', '2026-09-09', 'Tüm servis logları tek toplayıcıya, 30 gün saklama.', ['altyapı']),
  T('t13', 10, 'p3', 'SSL sertifikası otomatik yenileme', 'DONE', 'MEDIUM', 'u6', '2026-08-25', '2026-08-30', 'Yenileme cron ile otomatik, uyarı e-postası kuruldu.', ['altyapı']),
  T('t14', 31, 'p4', 'Talep formunda zorunlu alan kontrolü', 'TODO', 'MEDIUM', 'u5', '2026-09-03', '2026-09-07', 'Boş gönderimler engellenecek, hata metinleri alan altında.', ['destek']),
  T('t15', 32, 'p4', 'SLA sayacı duraklatma kuralı', 'IN_PROGRESS', 'HIGH', 'u1', '2026-09-01', '2026-09-05', 'Müşteri yanıtı beklenirken sayaç duracak.', ['destek', 'kural']),
  T('t16', 33, 'p4', 'Hazır yanıt şablonları', 'TODO', 'LOW', 'u5', '2026-09-16', '2026-09-22', 'En sık 10 yanıt şablon olarak tanımlanacak.', ['destek']),
  T('t17', 34, 'p4', 'Kapatılan talep memnuniyet anketi', 'DONE', 'MEDIUM', 'u1', '2026-08-24', '2026-08-27', 'Tek soruluk anket, kapanıştan 2 saat sonra.', ['destek']),
  T('t18', 46, 'p1', 'Yetki matrisi gözden geçirme', 'CANCELLED', 'LOW', 'u1', '2026-09-08', '2026-09-12', 'Kapsam yeni sürüme ertelendi.', ['güvenlik']),
  T('t19', 17, 'p2', 'Sürüm 2.4 mağaza gönderimi', 'TODO', 'URGENT', 'u6', '2026-09-21', '2026-09-25', 'App Store ve Play gönderimi, sürüm notları ve ekran görüntüleri.', ['mobil', 'sürüm']),
  T('t20', 47, 'p1', 'Teklif onay akışı yeniden tasarım', 'TODO', 'MEDIUM', 'u3', '2026-09-21', '2026-10-02', 'Çok adımlı onay ekranı sadeleştirilecek.', ['ux']),
  T('t21', 11, 'p3', 'Yük testi senaryoları', 'TODO', 'HIGH', 'u5', '2026-09-23', '2026-09-29', 'Kampanya dönemi trafiği için 3 senaryo.', ['test', 'altyapı']),
  T('t22', 35, 'p4', 'Destek raporları panosu', 'TODO', 'MEDIUM', 'u1', '2026-09-17', '2026-09-30', 'Haftalık SLA ve kategori dağılımı.', ['destek', 'rapor']),
  T('t23', 18, 'p2', 'Karanlık mod desteği', 'IN_PROGRESS', 'LOW', 'u2', '2026-09-14', '2026-09-24', 'Sistem temasına uyum, renk belirteçleri.', ['mobil', 'ux']),
  T('t24', 12, 'p3', 'Ağ geçidi sertifika rotasyonu', 'TODO', 'URGENT', 'u4', '2026-09-15', '2026-09-16', 'Süresi dolan ara sertifika değiştirilecek.', ['altyapı', 'güvenlik']),
];
SEED[0].comments = [
  { ini: 'ZA', who: 'Zeynep Arslan', when: 'dün 16:20', body: 'Alanın etiketini “Satır indirimi (%)” yaptım, tasarımda güncel.' },
  { ini: 'MD', who: 'Mert Doğan', when: 'bugün 09:05', body: 'Onay eşiğini ayarlardan okuyacak şekilde bağladım, testte.' },
];
SEED[0].files = 2;
SEED[5].comments = [{ ini: 'AY', who: 'Ayşe Yıldız', when: '2 gün önce', body: 'Uçak modunda 20 görevle denedim, sıra korunuyor.' }];

export const ACTIVITY = [
  { ini: 'MD', who: 'Mert Doğan', what: 'SAT-42 görevini “Devam ediyor” yaptı.', when: '12 dakika önce' },
  { ini: 'ZA', who: 'Zeynep Arslan', what: 'MOB-15 görevine tasarım dosyası ekledi.', when: '1 saat önce' },
  { ini: 'AY', who: 'Ayşe Yıldız', what: 'MOB-13 görevine yorum yazdı.', when: '3 saat önce' },
  { ini: 'CÖ', who: 'Can Özkan', what: 'ALT-7 görevini kendine atadı.', when: 'bugün 08:40' },
  { ini: 'EK', who: 'Elif Kaya', what: 'DST-32 için termini 5 Eylül’e çekti.', when: 'dün 17:55' },
  { ini: 'BŞ', who: 'Burak Şen', what: 'SAT-45 görevini tamamladı.', when: 'dün 14:10' },
];

export const WEEKLY_DONE = [
  { label: '28 Tem', count: 6 }, { label: '4 Ağu', count: 9 }, { label: '11 Ağu', count: 7 },
  { label: '18 Ağu', count: 12 }, { label: '25 Ağu', count: 10 }, { label: '1 Eyl', count: 5 },
];
