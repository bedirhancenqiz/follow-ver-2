import type { Role } from "@/generated/prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: Role;
      /** Giris anindaki User.sessionVersion; DB'deki degerle eslesmezse oturum gecersizdir. */
      sv: number;
    };
  }
  interface User {
    role: Role;
    sessionVersion?: number;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    sv?: number;
  }
}
