import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { disconnectUser } from "@/server/realtime";

/**
 * Oturum cookie'sini temizler. Pasife alinan kullanici (src/lib/dal.ts) buraya yonlendirilir;
 * aksi halde gecerli cookie ile /login <-> / arasinda dongude kalirdi.
 */
// Yalnizca bilinen nedenler eslenir; parametre dogrudan yonlendirme adresine yazilmaz.
const TARGETS: Record<string, string> = {
  disabled: "/login?error=disabled",
  expired: "/login?error=session",
};

function isPrefetch(request: NextRequest): boolean {
  // Flight basliklari burada gizlidir; asil kontrol server.ts icindedir.
  // purpose / sec-purpose tarayici prefetch'i icin yedek olarak kalir.
  const secPurpose = request.headers.get("sec-purpose");
  return request.headers.get("purpose") === "prefetch" || Boolean(secPurpose?.includes("prefetch"));
}

export async function GET(request: NextRequest) {
  if (isPrefetch(request)) {
    return new Response(null, { status: 204 });
  }
  // Cookie silinse de JWT kopyasi gecerli kalmasin: sessionVersion artar, eski token duser.
  const session = await auth();
  const userId = session?.user?.id;
  if (userId) {
    await prisma.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
    });
    disconnectUser(userId);
  }
  await signOut({ redirect: false });
  redirect(TARGETS[request.nextUrl.searchParams.get("reason") ?? ""] ?? "/login");
}
