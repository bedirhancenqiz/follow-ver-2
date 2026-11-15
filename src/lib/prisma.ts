import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL tanımlı değil.");
  }
  // Havuz boyutu ayarlanabilir: `prisma dev` (PGlite) ayni anda yalnizca tek baglantiyi
  // guvenle kaldirir, fazlasini ECONNRESET ile keser ("Server has closed the connection").
  // Gercek PostgreSQL'de bos birakilir (pg varsayilani 10).
  const max = Number.parseInt(process.env.DATABASE_POOL_MAX ?? "", 10);
  const adapter = new PrismaPg({
    connectionString,
    ...(Number.isFinite(max) && max > 0 ? { max } : {}),
  });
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
