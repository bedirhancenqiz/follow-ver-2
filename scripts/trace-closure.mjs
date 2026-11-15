#!/usr/bin/env node
/**
 * next.config.ts icindeki outputFileTracingIncludes listesini uretir.
 *
 * Neden gerekli: Next'in dosya izlemesi KENDI sunucusu icindir ve dosya dosya calisir.
 * Bizim custom server'imiz (server.ts, tsx ile CJS cozumlemesi) ve konteyner acilisindaki
 * `prisma migrate deploy` farkli bir bagimlilik kapanisi ister; eksik kalirsa imaj
 * "Cannot find module ..." ile acilista patlar.
 *
 * Kullanim (follow/ icinde):
 *   node scripts/trace-closure.mjs          # listeyi yazdirir
 *   node scripts/trace-closure.mjs --check  # next.config.ts guncel mi, degilse cikis 1
 *
 * Bagimlilik ekleyip cikardiktan sonra calistirin ve ciktiyi next.config.ts'e koyun.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Custom server ve migration'in ihtiyac duydugu giris paketleri. */
const ROOTS = [
  "@auth/core",
  "tsx",
  "prisma",
  "@prisma/adapter-pg",
  "@prisma/client",
  "pg",
  "socket.io",
  "bcryptjs",
  // server.ts zamanlayiciyi baslatir: scheduler -> due-reminders / notification-digest ->
  // e-posta (nodemailer) ve dogrulama sabitleri (zod). Eksik olunca uretim acilista patliyordu.
  "nodemailer",
  "zod",
  "next-auth",
];

/**
 * Hicbir sey atlanmaz. Denendi: @prisma/studio-core ve @prisma/dev "yalnizca gelistirme"
 * gibi gorunse de prisma CLI bunlari acilista kosulsuz require ediyor; disarida birakilinca
 * `prisma migrate deploy` "Cannot find module '@prisma/studio-core/data/bff'" ile patliyor.
 */
const SKIP = new Set();

const seen = new Set();

function walk(name) {
  if (seen.has(name) || SKIP.has(name)) return;
  const dir = join("node_modules", name);
  if (!existsSync(join(dir, "package.json"))) return; // kurulu degil (ör. baska platformun binary'si)
  seen.add(name);
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  for (const dep of Object.keys(pkg.dependencies ?? {})) walk(dep);
  for (const dep of Object.keys(pkg.optionalDependencies ?? {})) walk(dep);
}

for (const root of ROOTS) walk(root);

// esbuild'in platforma ozel binary'si: host'ta ve imajda farkli paket kurulu olur.
const names = [...seen, "@esbuild"].sort();
const lines = names.map((name) => `      "./node_modules/${name}/**",`);

if (process.argv.includes("--check")) {
  const config = readFileSync("next.config.ts", "utf8");
  const missing = names.filter((name) => !config.includes(`"./node_modules/${name}/**"`));
  if (missing.length > 0) {
    console.error("next.config.ts eksik paketler içeriyor:\n  " + missing.join("\n  "));
    console.error("\nListeyi yenilemek için: node scripts/trace-closure.mjs");
    process.exit(1);
  }
  console.log(`next.config.ts güncel (${names.length} paket).`);
} else {
  console.log(lines.join("\n"));
  console.error(`\n# ${names.length} paket. next.config.ts içindeki listeyle değiştirin.`);
}
