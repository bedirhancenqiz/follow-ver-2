import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    // Yetki testleri gercek bir PostgreSQL'e yazar; ayni anda calisirlarsa
    // birbirlerinin fixture'larini bozarlar.
    fileParallelism: false,
    globalSetup: ["tests/setup/global-setup.ts"],
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    environment: "node",
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
  resolve: {
    alias: { "@": resolve(import.meta.dirname, "src") },
  },
});
