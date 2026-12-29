import type { Role } from "@/generated/prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: Role;
      /** Giris anindaki User.sessionVersion; DB'deki degerle eslesmezse oturum gecersizdir. */
      sv: number;
      mcp: boolean;
      /** false ise TOTP henuz kurulmamistir; uygulama /setup-2fa disina cikamaz. */
      tfa: boolean;
    };
  }
  interface User {
    role: Role;
    sessionVersion?: number;
    mustChangePassword?: boolean;
    totpEnabled?: boolean;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    sv?: number;
    mcp?: boolean;
    tfa?: boolean;
  }
}
