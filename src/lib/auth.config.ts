import type { NextAuthConfig } from "next-auth";

/** Oturum gerektirmeyen sayfalar. */
const PUBLIC_PATHS = ["/forgot", "/logout"];
const PUBLIC_PREFIXES = ["/invite/", "/reset/"];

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
        return isLoggedIn ? Response.redirect(new URL("/", request.nextUrl)) : true;
      }
      if (PUBLIC_PATHS.includes(pathname)) return true;
      if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
      return isLoggedIn;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.sv = user.sessionVersion ?? 0;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      // Eski (alan eklenmeden once uretilmis) token'larda sv yoktur; 0 sayilir.
      session.user.sv = token.sv ?? 0;
      return session;
    },
  },
} satisfies NextAuthConfig;
