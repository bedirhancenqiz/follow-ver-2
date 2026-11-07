/** Mail sahibi (kişi) renkleri — takvim çubukları (SPEC §3.3).
 *  CSS tarafında 6 renk tanımlı (globals.css --owner-1..6-base/tint); kullanıcı
 *  sayısı 6'yı aşarsa sırayla döner. Kişinin rengi, sıralı konumuna göre sabittir. */
export const OWNER_COLOR_COUNT = 6;

export function ownerColorVars(position: number): { base: string; tint: string } {
  const slot = ((position % OWNER_COLOR_COUNT) + OWNER_COLOR_COUNT) % OWNER_COLOR_COUNT;
  return { base: `var(--owner-${slot + 1}-base)`, tint: `var(--owner-${slot + 1}-tint)` };
}

/** Verilen kullanıcı kimliklerine, sıralarına göre (0'dan baslayarak) renk atar. */
export function buildOwnerColorIndex(orderedUserIds: string[]): Map<string, number> {
  const index = new Map<string, number>();
  orderedUserIds.forEach((id, position) => index.set(id, position % OWNER_COLOR_COUNT));
  return index;
}
