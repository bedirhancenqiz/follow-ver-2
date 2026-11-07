import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Follow",
  description: "Ekip içi iş takip ve haberleşme uygulaması",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
