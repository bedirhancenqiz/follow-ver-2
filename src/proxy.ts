import NextAuth from "next-auth";
import {
  NextResponse,
  type NextFetchEvent,
  type NextMiddleware,
  type NextRequest,
} from "next/server";
import { authConfig } from "@/lib/auth.config";
import { clientIpFromHeaders, createIpPolicy, type IpPolicy } from "@/server/ip-guard";

// Iyimser oturum kontrolu: sadece cookie okur, veritabanina gitmez.
// Gercek yetki kontrolu her sorguda server tarafinda (src/lib/dal.ts) yapilir.
const { auth } = NextAuth(authConfig);

// `auth` dogrudan middleware olarak calisir; tip tanimlarinda bu imza yer almadigi icin cast gerekir.
const authProxy = auth as unknown as NextMiddleware;

// Ag kisiti (ikinci katman): IP'yi server.ts cozup CLIENT_IP_HEADER ile buraya tasir.
let ipPolicy: IpPolicy | null = null;
function getIpPolicy(): IpPolicy {
  ipPolicy ??= createIpPolicy({
    allowedNetworks: process.env.ALLOWED_NETWORKS,
    trustProxy: process.env.TRUST_PROXY,
    allowLocalhost: process.env.NODE_ENV !== "production",
  });
  return ipPolicy;
}

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  const policy = getIpPolicy();
  if (!policy.isAllowed(clientIpFromHeaders(request.headers, policy))) {
    return new NextResponse("Erişim yalnızca şirket ağından yapılabilir.", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  return authProxy(request, event);
}

export const config = {
  matcher: [
    "/((?!api/auth|api/health|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico)$).*)",
  ],
};
