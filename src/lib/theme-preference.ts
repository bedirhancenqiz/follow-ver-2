/** Aydınlık/karanlık mod tercihi cookie'de tutulur: sunucu ilk render'da dogru temayı basar.
 *  Cookie yoksa isletim sisteminin tercihi gecerlidir (bkz. globals.css prefers-color-scheme). */
export const THEME_COOKIE = "follow_theme";
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export type Theme = "light" | "dark";

export function parseTheme(value: string | undefined | null): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}
