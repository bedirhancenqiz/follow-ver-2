import { execFileSync } from "node:child_process";

/**
 * TEST_DATABASE_URL verilmisse test veritabanini sifirdan kurar.
 * Verilmemisse yalnizca DB gerektirmeyen birim testleri calisir; yetki testleri
 * kendilerini atlar (bkz. tests/authz/*.test.ts icindeki describe.skipIf).
 *
 * Yerelde:
 *   docker compose up -d postgres
 *   docker compose exec -T postgres psql -U follow -c 'CREATE DATABASE follow_test'
 *   TEST_DATABASE_URL=postgresql://follow:parola@localhost:5432/follow_test npm run test
 */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    console.warn(
      "\n[test] TEST_DATABASE_URL yok — yetki testleri atlanacak, yalnızca birim testleri çalışır.\n",
    );
    return;
  }
  if (!/test/i.test(new URL(url).pathname)) {
    throw new Error(
      `Güvenlik: TEST_DATABASE_URL veritabanı adında "test" geçmeli (gelen: ${new URL(url).pathname}). ` +
        "Testler şemayı sıfırlar.",
    );
  }

  // Prisma 7'de reset seed calistirmaz; --skip-seed secenegi kaldirildi (verilirse hata verir).
  execFileSync("node", ["node_modules/prisma/build/index.js", "migrate", "reset", "--force"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });
}
