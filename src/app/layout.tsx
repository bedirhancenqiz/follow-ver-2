import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { cookies } from "next/headers";
import { parseTheme, THEME_COOKIE } from "@/lib/theme-preference";
import "./globals.css";

// Archivo build sirasinda indirilip yerelden sunulur (next/font): calisma zamaninda
// Google Fonts'a baglanti gerekmez — uygulama yalniz sirket agindan erisilir (bkz. CLAUDE.md).
const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "600", "800"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Follow",
  description: "Ekip içi iş takip ve haberleşme uygulaması",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html lang="tr" data-theme={theme ?? undefined} className={archivo.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
