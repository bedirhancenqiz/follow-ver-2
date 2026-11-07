import { defineConfig, devices } from "@playwright/test";

/**
 * E2E testleri CALISAN bir yigin ister:
 *   docker compose -f docker-compose.test.yml up -d      (postgres + mailpit)
 *   npm run db:deploy && npm run db:seed
 *   npm run dev
 *   npm run test:e2e
 *
 * E2E_BASE_URL ile calisan bir kuruluma da yoneltilebilir.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  // Akislar ayni veritabanini paylasir; sirali kosmak gurultuyu onler.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "tr-TR",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
