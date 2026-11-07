import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { signOut } from "@/lib/auth";

/**
 * Oturum cookie'sini temizler. Pasife alinan kullanici (src/lib/dal.ts) buraya yonlendirilir;
 * aksi halde gecerli cookie ile /login <-> / arasinda dongude kalirdi.
 */
export async function GET(request: NextRequest) {
  await signOut({ redirect: false });
  const disabled = request.nextUrl.searchParams.get("reason") === "disabled";
  redirect(disabled ? "/login?error=disabled" : "/login");
}
