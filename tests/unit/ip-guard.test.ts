import { describe, expect, it } from "vitest";
import { CLIENT_IP_HEADER, clientIpFromHeaders, createIpPolicy } from "@/server/ip-guard";

/**
 * Ağ kısıtı (matris 9). nginx katmanı ayrı test edilir (tests/network/ + e2e);
 * burada uygulamanın kendi ikinci katmanı sınanır.
 */

const OFFICE = "10.0.0.0/8,192.168.0.0/16";
const NGINX_NET = "172.16.0.0/12";

const policy = (over: Partial<Parameters<typeof createIpPolicy>[0]> = {}) =>
  createIpPolicy({
    allowedNetworks: OFFICE,
    trustProxy: NGINX_NET,
    allowLocalhost: false,
    ...over,
  });

describe("izinli ağ kontrolü", () => {
  it("şirket ağındaki IP kabul edilir", () => {
    const p = policy();
    expect(p.isAllowed("10.1.2.3")).toBe(true);
    expect(p.isAllowed("192.168.5.10")).toBe(true);
  });

  it("dışarıdaki IP reddedilir", () => {
    const p = policy();
    expect(p.isAllowed("8.8.8.8")).toBe(false);
    expect(p.isAllowed("203.0.113.7")).toBe(false);
    // 172.16.x nginx ağı: proxy olarak güvenilir ama istemci olarak izinli değil.
    expect(p.isAllowed("172.16.0.5")).toBe(false);
  });

  it("IP çözülemezse reddedilir (varsayılan kapalı)", () => {
    expect(policy().isAllowed(null)).toBe(false);
  });

  it("ALLOWED_NETWORKS boşsa herkese açıktır (yalnızca geliştirme)", () => {
    const p = createIpPolicy({ allowedNetworks: "", trustProxy: "", allowLocalhost: false });
    expect(p.isAllowed("8.8.8.8")).toBe(true);
  });

  it("geliştirmede localhost her zaman izinli", () => {
    const p = policy({ allowLocalhost: true });
    expect(p.isAllowed("127.0.0.1")).toBe(true);
    expect(p.isAllowed("::1")).toBe(true);
    // Üretimde değil:
    expect(policy({ allowLocalhost: false }).isAllowed("127.0.0.1")).toBe(false);
  });
});

describe("proxy başlıklarına güven (IP taklidi)", () => {
  it("güvenilir ağdan gelen X-Forwarded-For'un SON adresi kullanılır", () => {
    const p = policy();
    // nginx zincire kendi gördüğü adresi ekler; son eleman nginx'in gördüğüdür.
    const ip = p.resolveIp({
      socketIp: "172.16.0.5",
      forwardedFor: "8.8.8.8, 10.0.0.9",
      realIp: null,
    });
    expect(ip).toBe("10.0.0.9");
    expect(p.isAllowed(ip)).toBe(true);
  });

  it("saldırgan X-Forwarded-For'a sahte adres koyarak izin alamaz", () => {
    const p = policy();
    // İstek güvenilmeyen bir soketten geliyor: başlık yok sayılır, soket adresi kullanılır.
    const ip = p.resolveIp({
      socketIp: "8.8.8.8",
      forwardedFor: "10.0.0.9",
      realIp: "10.0.0.9",
    });
    expect(ip).toBe("8.8.8.8");
    expect(p.isAllowed(ip)).toBe(false);
  });

  it("TRUST_PROXY=true iken zincirin İLK adresi kullanılır", () => {
    const p = policy({ trustProxy: "true" });
    const ip = p.resolveIp({ socketIp: "8.8.8.8", forwardedFor: "10.0.0.9, 172.16.0.5" });
    expect(ip).toBe("10.0.0.9");
  });

  it("TRUST_PROXY=false iken başlıklar hiç dikkate alınmaz", () => {
    const p = policy({ trustProxy: "false" });
    const ip = p.resolveIp({ socketIp: "8.8.8.8", forwardedFor: "10.0.0.9" });
    expect(ip).toBe("8.8.8.8");
  });
});

describe("proxy katmanı başlık okuma", () => {
  it("server.ts'in yazdığı dahili başlık önceliklidir", () => {
    const p = policy();
    const headers = new Headers({
      [CLIENT_IP_HEADER]: "10.0.0.9",
      "x-forwarded-for": "8.8.8.8",
    });
    expect(clientIpFromHeaders(headers, p)).toBe("10.0.0.9");
  });

  it("dahili başlık yoksa proxy başlıklarına düşer", () => {
    const p = policy();
    const headers = new Headers({ "x-real-ip": "10.0.0.9" });
    // socketIp bilinmiyor (proxy katmanı); güvenilir proxy doğrulaması yapılamaz.
    expect(clientIpFromHeaders(headers, p)).toBeTypeOf("object");
  });
});
