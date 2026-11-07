/** Liste / kanban tercihi cookie'de tutulur: sunucu ilk render'da dogru gorunumu basar. */
export const VIEW_COOKIE = "follow_view";
export const VIEW_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export type ProjectView = "list" | "board";

/** Kanbanda gosterilen sutunlar (CANCELLED urun karari geregi panoda yok). */
export const BOARD_STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"] as const;
export type BoardStatus = (typeof BOARD_STATUSES)[number];

export function parseView(value: string | string[] | undefined | null): ProjectView | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "board" || raw === "list" ? raw : null;
}

export function isBoardStatus(value: string): value is BoardStatus {
  return (BOARD_STATUSES as readonly string[]).includes(value);
}
