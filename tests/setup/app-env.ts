import { vi } from "vitest";

/**
 * Uygulama modullerini test ortaminda calistirilabilir hale getirir.
 * ONEMLI: bu dosya, uygulama kodunu import eden HER test dosyasinin EN USTUNDE
 * (diger importlardan once) import edilmelidir — `src/lib/prisma.ts` DATABASE_URL'i
 * import aninda okur.
 */
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.DATABASE_POOL_MAX ??= "2";
process.env.AUTH_SECRET ??= "test-secret-en-az-32-karakter-olsun-diye";
process.env.APP_URL ??= "http://localhost:3000";
process.env.UPLOAD_DIR ??= "/tmp/follow-test-uploads";
process.env.LOG_LEVEL ??= "error";

/** Testin o an "kim olarak" istek yaptigi. `actAs(null)` = oturumsuz. */
let currentUserId: string | null = null;

export function actAs(userId: string | null): void {
  currentUserId = userId;
}

// Auth.js oturumu: gercek cookie yerine testin sectigi kullanici.
vi.mock("@/lib/auth", () => ({
  auth: async () => (currentUserId ? { user: { id: currentUserId } } : null),
  signIn: vi.fn(),
  signOut: vi.fn(),
  unstable_update: vi.fn(),
  handlers: {},
}));

/**
 * React cache() istek basina bellekler. Testte "istek" kavrami yok ve ayni sureçte
 * farkli kullanicilar olarak istek yapiyoruz; bellekleme acik kalirsa ikinci test
 * birincinin kullanicisini gorur. Bu yuzden cache() kimlik fonksiyonuna indirgenir.
 */
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, cache: <T>(fn: T) => fn };
});

/** next/navigation: redirect/notFound gercekte throw eder; testte ayirt edilebilir hale getirilir. */
export class RedirectError extends Error {
  constructor(public readonly to: string) {
    super(`redirect:${to}`);
  }
}
export class NotFoundError extends Error {
  constructor() {
    super("notFound");
  }
}

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
  notFound: () => {
    throw new NotFoundError();
  },
}));

// Server action'lar revalidatePath cagirir; test ortaminda islevsizdir.
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

// Socket.io sunucusu testte kurulmaz; emit'ler sessizce yutulur.
vi.mock("@/server/realtime", () => ({
  emitToProject: vi.fn(),
  emitMessage: vi.fn(),
  emitMessageDeleted: vi.fn(),
  disconnectUser: vi.fn(),
  evictFromProject: vi.fn(async () => {}),
  emitNotification: vi.fn(),
  getIo: () => null,
}));

// E-posta gonderimi testte agi kullanmasin.
vi.mock("@/lib/mail", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/mail")>();
  return { ...actual, sendMail: vi.fn(async () => ({ sent: false, reason: "test" })) };
});

/** İstemci IP'si okuyan hız sınırı yardımcısı için sabit bir IP. */
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-follow-client-ip": "10.0.0.1" }),
  cookies: async () => ({ get: () => undefined, set: () => {} }),
}));
