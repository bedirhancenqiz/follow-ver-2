import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL tanımlı değil.");
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Tek baglanti havuzu: dev'de HMR, uretimde ise custom server (server.ts) ile Next'in
// kendi paketi ayri modul ornekleri olusturdugu icin ornek globalThis'te paylasilir.
export const prisma = globalForPrisma.prisma ?? createClient();
globalForPrisma.prisma = prisma;
