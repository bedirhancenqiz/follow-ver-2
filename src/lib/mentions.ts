/**
 * Mention bicimi: @[Ad Soyad](userId)
 * Metinde bu sekilde saklanir; render'da baglantiya, bildirim gonderirken kullanici id'sine cevrilir.
 */
export const MENTION_PATTERN = String.raw`@\[([^\]\n]{1,80})\]\(([A-Za-z0-9_-]{1,40})\)`;

export function mentionRegex(): RegExp {
  return new RegExp(MENTION_PATTERN, "g");
}

/** Metindeki benzersiz kullanici id'leri. */
export function extractMentionIds(text: string): string[] {
  const ids = new Set<string>();
  for (const match of text.matchAll(mentionRegex())) ids.add(match[2]);
  return [...ids];
}

/** Bildirim/e-posta ozetleri icin mention'lari sade "@Ad" haline getirir. */
export function mentionsToPlainText(text: string): string {
  return text.replace(mentionRegex(), (_match, name: string) => `@${name}`);
}

export function excerpt(text: string, max = 160): string {
  const plain = mentionsToPlainText(text).replace(/\s+/g, " ").trim();
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
}

/** Mention eklemek icin metnin imlecten onceki "@..." parcasini bulur. */
export function findMentionQuery(
  text: string,
  caret: number,
): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const match = /(^|[\s(])@([^\s@[\]()]{0,40})$/.exec(before);
  if (!match) return null;
  return { start: caret - match[2].length - 1, query: match[2] };
}
