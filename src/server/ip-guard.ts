import type { IncomingMessage } from "node:http";
import { ipInAny, parseCidrList, type Cidr } from "./ip";

/**
 * server.ts'in cozdugu gercek istemci IP'sini Next.js proxy katmanina tasiyan dahili baslik.
 * Her istekte ustune yazilir (veya silinir), bu yuzden disaridan uydurulamaz.
 */
export const CLIENT_IP_HEADER = "x-follow-client-ip";

const LOCALHOST = parseCidrList("127.0.0.0/8,::1/128");

export type IpPolicyOptions = {
  /** Erisime izin verilen aglar (bos ise herkese acik). */
  allowedNetworks: string | undefined;
  /**
   * X-Forwarded-For / X-Real-IP basliklarina guvenilecek proxy aglari (nginx).
   * "true" verilirse zincirin tamamina guvenilir (proxy'nin arkasindaki her sey).
   */
  trustProxy: string | undefined;
  /** Gelistirmede localhost her zaman izinlidir. */
  allowLocalhost?: boolean;
};

export type ResolveIpInput = {
  /** TCP soketinin uzak adresi; Next.js proxy katmaninda bilinmez (null). */
  socketIp?: string | null;
  realIp?: string | null;
  forwardedFor?: string | null;
};

export type IpPolicy = {
  allowed: Cidr[];
  trustedProxies: Cidr[];
  trustAllProxies: boolean;
  allowLocalhost: boolean;
  resolveIp(input: ResolveIpInput): string | null;
  isAllowed(ip: string | null): boolean;
};

function forwardedList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function createIpPolicy(opts: IpPolicyOptions): IpPolicy {
  const trustProxy = opts.trustProxy?.trim() ?? "";
  const trustAllProxies = trustProxy.toLowerCase() === "true";
  const allowed = parseCidrList(opts.allowedNetworks);
  const trustedProxies =
    trustAllProxies || trustProxy.toLowerCase() === "false" ? [] : parseCidrList(trustProxy);
  const allowLocalhost = opts.allowLocalhost ?? false;

  return {
    allowed,
    trustedProxies,
    trustAllProxies,
    allowLocalhost,

    resolveIp({ socketIp = null, realIp, forwardedFor }) {
      if (trustAllProxies) {
        // TRUST_PROXY=true: zincirin tamamina guvenilir, ilk adres gercek istemcidir.
        const first = forwardedList(forwardedFor)[0];
        if (first) return first;
        if (realIp?.trim()) return realIp.trim();
        return socketIp;
      }
      // CIDR listesi: yalnizca istek kendi nginx'imizden geliyorsa basliklara guvenilir.
      if (socketIp && trustedProxies.length > 0 && ipInAny(socketIp, trustedProxies)) {
        if (realIp?.trim()) return realIp.trim();
        // nginx kendi gordugu adresi listenin SONUNA ekler; oncekiler istemci tarafindan yazilabilir.
        const chain = forwardedList(forwardedFor);
        const last = chain[chain.length - 1];
        if (last) return last;
      }
      return socketIp;
    },

    isAllowed(ip) {
      if (allowed.length === 0) return true;
      if (!ip) return false;
      if (allowLocalhost && ipInAny(ip, LOCALHOST)) return true;
      return ipInAny(ip, allowed);
    },
  };
}

export type IpGuard = IpPolicy & {
  /** Gercek istemci IP'sini dondurur; proxy guvenilir degilse soket adresini kullanir. */
  clientIp(req: IncomingMessage): string | null;
};

function headerFirst(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v;
}

export function createIpGuard(opts: IpPolicyOptions): IpGuard {
  const policy = createIpPolicy(opts);
  return {
    ...policy,
    clientIp(req) {
      return policy.resolveIp({
        socketIp: req.socket.remoteAddress ?? null,
        realIp: headerFirst(req.headers["x-real-ip"]),
        forwardedFor: headerFirst(req.headers["x-forwarded-for"]),
      });
    },
  };
}

/**
 * Next.js proxy katmani icin istemci IP'si. Once server.ts'in yazdigi dahili baslik,
 * o yoksa (ör. custom server olmadan calistirma) proxy basliklari kullanilir.
 */
export function clientIpFromHeaders(headers: Headers, policy: IpPolicy): string | null {
  const injected = headers.get(CLIENT_IP_HEADER)?.trim();
  if (injected) return injected;
  return policy.resolveIp({
    socketIp: null,
    realIp: headers.get("x-real-ip"),
    forwardedFor: headers.get("x-forwarded-for"),
  });
}
