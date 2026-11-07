import { defineConfig } from "prisma/config";

// Prisma 7 .env dosyasini otomatik yuklemez; Node 20.6+ yerlesik loadEnvFile ile yukleriz.
try {
  process.loadEnvFile(".env");
} catch {
  // .env yoksa (ör. Docker'da degiskenler ortamdan gelir) sessizce devam et
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
