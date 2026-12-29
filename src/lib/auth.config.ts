import type { NextAuthConfig } from "next-auth";

/** Oturum gerektirmeyen sayfalar. */
const PUBLIC_PATHS = ["/forgot", "/logout"];
const PUBLIC_PREFIXES = ["/invite/", "/reset/"];

function postLoginPath(user: { tfa?: boolean; mcp?: boolean } | undefined): string {
  if (user?.tfa === false) return "/setup-2fa";
  if (user?.mcp) return "/profile";
  return "/";
}

/**
 * Veritabani bagimliligi olmayan Auth.js ayarlari.
 * proxy.ts bu dosyayi kullanir; Prisma buraya import edilmemeli.
 */
export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 gun
  },
  trustHost: true,
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const { pathname } = request.nextUrl;
      if (pathname === "/login") {
        if (!isLoggedIn) return true;
        return Response.redirect(new URL(postLoginPath(auth?.user), request.nextUrl));
      }
      if (PUBLIC_PATHS.includes(pathname)) return true;
      if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
      // tfa yalnizca acikca false ise kurulum zorunlu: eski token'larda alan yoktur,
      // DAL totpEnabled'i veritabanindan okuyarak asil kontrolu yapar.
      if (isLoggedIn && auth?.user?.tfa === false) {
        if (pathname === "/setup-2fa" || pathname === "/logout") return true;
        return Response.redirect(new URL("/setup-2fa", request.nextUrl));
      }
      if (isLoggedIn && pathname === "/setup-2fa") {
        return Response.redirect(new URL(postLoginPath(auth?.user), request.nextUrl));
      }
      if (isLoggedIn && auth?.user?.mcp && pathname !== "/profile") {
        return Response.redirect(new URL("/profile", request.nextUrl));
      }
      return isLoggedIn;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.sv = user.sessionVersion ?? 0;
        token.mcp = Boolean(user.mustChangePassword);
        token.tfa = Boolean(user.totpEnabled);
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      // Eski (alan eklenmeden once uretilmis) token'larda sv yoktur; 0 sayilir.
      session.user.sv = token.sv ?? 0;
      session.user.mcp = Boolean(token.mcp);
      session.user.tfa = token.tfa !== false;
      return session;
    },
  },
} satisfies NextAuthConfig;
