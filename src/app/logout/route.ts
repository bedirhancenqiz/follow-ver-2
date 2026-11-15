import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { signOut } from "@/lib/auth";

/**
 * Oturum cookie'sini temizler. Pasife alinan kullanici (src/lib/dal.ts) buraya yonlendirilir;
 * aksi halde gecerli cookie ile /login <-> / arasinda dongude kalirdi.
 */
// Yalnizca bilinen nedenler eslenir; parametre dogrudan yonlendirme adresine yazilmaz.
const TARGETS: Record<string, string> = {
  disabled: "/login?error=disabled",
  expired: "/login?error=session",
};

export async function GET(request: NextRequest) {
  await signOut({ redirect: false });
  redirect(TARGETS[request.nextUrl.searchParams.get("reason") ?? ""] ?? "/login");
}
