import "./src/lib/env";
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import next from "next";
import { CLIENT_IP_HEADER, createIpGuard } from "./src/server/ip-guard";
import { initRealtime } from "./src/server/realtime";
import { startScheduler } from "./src/server/scheduler";
import { log } from "./src/lib/log";
import { HTTP_RULE, checkRateLimit } from "./src/server/rate-limit";
import { isLogoutPrefetch } from "./src/server/logout-prefetch";

// Tek Node sureci: Next.js ve Socket.io ayni HTTP sunucusunu (ve portu) paylasir.
const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME ?? "0.0.0.0";
const port = Number.parseInt(process.env.PORT ?? "3000", 10);

// Ag kisiti: nginx'e ek olarak uygulama da ayni listeyi kontrol eder.
const ipGuard = createIpGuard({
  allowedNetworks: process.env.ALLOWED_NETWORKS,
  trustProxy: process.env.TRUST_PROXY,
  allowLocalhost: dev, // gelistirmede localhost her zaman izinli
});

// Uretimde ag kisiti zorunludur: liste bos (veya tumu gecersiz) ise uygulama herkese acik
// kalirdi. Sessizce acik calismak yerine baslamayi reddeder; bilincli olarak acmak icin
// ALLOW_ALL_NETWORKS=true verilir.
if (!dev && ipGuard.allowed.length === 0) {
  if (process.env.ALLOW_ALL_NETWORKS === "true") {
    log.warn("ALLOW_ALL_NETWORKS=true; ağ kısıtı KAPALI, uygulama tüm IP'lere açık");
  } else {
    log.error(
      "ALLOWED_NETWORKS tanımlı değil veya geçersiz; uygulama başlatılmadı. " +
        "Şirket ağlarını CIDR olarak verin (ör. 10.0.0.0/8,192.168.0.0/16).",
    );
    process.exit(1);
  }
}
if (!dev && !process.env.AUTH_SECRET) {
  log.error("AUTH_SECRET tanımlı değil; uygulama başlatılmadı.");
  process.exit(1);
}

// Uretim (standalone) imajinda next.config.ts calisma zamaninda OKUNMAZ: standalone'a
// izlenen `next` paketi TS config yukleyicisini (webpack) icermez. Next'in kendi
// standalone sunucusu gibi, build sirasinda cozulmus config .next/required-server-files.json
// icinden alinip ozel ortam degiskenine konur.
if (!dev && !process.env.__NEXT_PRIVATE_STANDALONE_CONFIG) {
  const configPath = join(process.cwd(), ".next", "required-server-files.json");
  if (existsSync(configPath)) {
    const required = JSON.parse(readFileSync(configPath, "utf8")) as { config: unknown };
    process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(required.config);
  } else {
    log.warn("required-server-files.json bulunamadı; next.config dosyadan okunacak", {
      configPath,
    });
  }
}

// hostname next()'e verilmez: Auth.js gibi kutuphaneler URL'i Host basligindan turetir (0.0.0.0 sizmasin).
const app = next({ dev, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const ip = ipGuard.clientIp(req);
    if (!ipGuard.isAllowed(ip)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Erişim yalnızca şirket ağından yapılabilir.");
      return;
    }
    const url = req.url ?? "";
    // Next.js Link /logout'u onceden yukler; flight basliklari route handler'da gizlenir.
    // Prefetch GET'i burada kesilmezse oturum cookie'si silinir ve sonraki sayfa girise atar.
    if (isLogoutPrefetch(req.method, url, req.headers)) {
      res.writeHead(204);
      res.end();
      return;
    }
    if (!url.startsWith("/api/health") && !url.startsWith("/_next/")) {
      const limit = checkRateLimit(`http:${ip ?? "unknown"}`, HTTP_RULE);
      if (!limit.ok) {
        res.writeHead(429, {
          "Content-Type": "text/plain; charset=utf-8",
          "Retry-After": String(limit.retryAfterSeconds),
        });
        res.end("Çok fazla istek. Lütfen biraz sonra tekrar deneyin.");
        return;
      }
    }
    // Cozulen IP'yi proxy katmanina tasi; disaridan gelen ayni isimli baslik daima ezilir.
    if (ip) req.headers[CLIENT_IP_HEADER] = ip;
    else delete req.headers[CLIENT_IP_HEADER];
    handle(req, res);
  });

  // Socket.io ayni portta: kendi istek yolunu (/socket.io) Next'ten once yakalar,
  // bu yuzden IP kontrolu allowRequest icinde tekrarlanir.
  initRealtime(httpServer, {
    isRequestAllowed: (req) => ipGuard.isAllowed(ipGuard.clientIp(req)),
  });

  httpServer.listen(port, hostname, () => {
    log.info("Follow başlatıldı", {
      mode: dev ? "development" : "production",
      url: `http://${hostname}:${port}`,
      socketPath: "/socket.io",
      allowedNetworks: ipGuard.allowed.length > 0 ? process.env.ALLOWED_NETWORKS : null,
    });
    // Vade hatirlatmalari (tek surec varsayimi; bkz. src/server/scheduler.ts).
    startScheduler();
  });
});
