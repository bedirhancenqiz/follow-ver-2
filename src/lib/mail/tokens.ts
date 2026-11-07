/**
 * Tasarım tokenları — e-posta şablonları için (src/app/globals.css ile aynı kaynaktan,
 * SPEC.md §3). E-posta istemcileri CSS değişkeni veya karanlık mod geçişini
 * güvenilir desteklemediğinden, burada yalnızca aydınlık mod değerleri sabit yazılır
 * ve inline stil olarak kullanılır (Tailwind e-postada çalışmaz).
 */
export const mailTokens = {
  colorBg: "#ffffff",
  colorSurface: "#f4f4f4",
  colorText: "#111111",
  colorTextMuted: "#737373", // color-text %55 opaklığın düz karşılığı
  colorDivider: "#d1d1d1", // color-divider %22 opaklığın düz karşılığı
  colorAccent: "#d92d20",
  colorAccent700: "#9f1c15",
  colorAccent100: "#fdeceb",
  // Archivo e-posta istemcilerinde güvenilir yüklenemez; sistem yazı tipi yığınına düşülür.
  fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  radius: "0", // SPEC.md §2: hicbir yerde kose yuvarlama yok
} as const;
