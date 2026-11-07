"use client";

import { useState, useSyncExternalStore } from "react";
import { THEME_COOKIE, THEME_COOKIE_MAX_AGE, type Theme } from "@/lib/theme-preference";

// Cookie yazimi bilesen govdesi disinda: React derleyicisi DOM yazimini burada bekler
// (bkz. CLAUDE.md "bilinmesi gereken tuzaklar").
function rememberTheme(theme: Theme) {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`;
  document.documentElement.setAttribute("data-theme", theme);
}

const QUERY = "(prefers-color-scheme: dark)";
function subscribeToOsTheme(callback: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}
function osPrefersDark() {
  return window.matchMedia(QUERY).matches;
}

const SunIcon = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const MoonIcon = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

/** initialTheme: sunucunun cookie'den okudugu deger; null ise kullanici henuz secim yapmamistir
 *  ve isletim sistemi tercihi gecerlidir (bkz. globals.css prefers-color-scheme). */
export function ThemeToggle({
  initialTheme,
  className = "",
}: {
  initialTheme: Theme | null;
  className?: string;
}) {
  const [override, setOverride] = useState<Theme | null>(initialTheme);
  // Disardan (OS ayari) degisen tercihi subscribe ile okur; sunucuda bilinmedigi icin
  // ilk render'da false varsayilir — gorunum zaten CSS media query ile dogru basilir,
  // bu deger yalniz dugmenin kendi etiketi/simgesi icindir.
  const osDark = useSyncExternalStore(subscribeToOsTheme, osPrefersDark, () => false);
  const theme: Theme = override ?? (osDark ? "dark" : "light");

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setOverride(next);
    rememberTheme(next);
  }

  const label = theme === "dark" ? "Aydınlık mod" : "Karanlık mod";

  return (
    <button type="button" onClick={toggle} className={className}>
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      {label}
    </button>
  );
}
