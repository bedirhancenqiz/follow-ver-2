import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Bicimlendirme kurallarini Prettier'e birakir (cakisan ESLint kurallarini kapatir).
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
    // design/ yalnizca referans kaynagidir; uygulama kodu degildir.
    "design/**",
    "docs/follow-handoff/**",
  ]),
]);

export default eslintConfig;
