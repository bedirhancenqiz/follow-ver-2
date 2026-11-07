/**
 * IPv4/IPv6 CIDR yardimcilari. Harici kutuphane gerektirmez.
 */

export type Cidr = { version: 4 | 6; network: bigint; bits: number };

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function parseIPv4(ip: string): bigint | null {
  const m = IPV4_RE.exec(ip);
  if (!m) return null;
  let out = 0n;
  for (let i = 1; i <= 4; i++) {
    const n = Number(m[i]);
    if (n < 0 || n > 255) return null;
    out = (out << 8n) | BigInt(n);
  }
  return out;
}

function parseIPv6(ip: string): bigint | null {
  // IPv4-mapped (::ffff:1.2.3.4) -> IPv4 olarak ele alinir (parseIp icinde)
  let head = ip;
  let embeddedV4: bigint | null = null;
  const lastColon = ip.lastIndexOf(":");
  if (lastColon !== -1 && ip.includes(".", lastColon)) {
    embeddedV4 = parseIPv4(ip.slice(lastColon + 1));
    if (embeddedV4 === null) return null;
    head = ip.slice(0, lastColon + 1) + "0:0";
  }

  const parts = head.split("::");
  if (parts.length > 2) return null;
  const left = parts[0] ? parts[0].split(":") : [];
  const right = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if (missing < 0 || (parts.length === 1 && missing !== 0)) return null;

  const groups = [...left, ...Array<string>(missing).fill("0"), ...right];
  if (groups.length !== 8) return null;

  let out = 0n;
  for (const g of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
    out = (out << 16n) | BigInt(parseInt(g, 16));
  }
  if (embeddedV4 !== null) {
    out = (out & ~0xffffffffn) | embeddedV4;
  }
  return out;
}

export function parseIp(raw: string): { version: 4 | 6; value: bigint } | null {
  let ip = raw.trim();
  if (ip.startsWith("[") && ip.endsWith("]")) ip = ip.slice(1, -1);
  // IPv4-mapped IPv6 -> IPv4
  const mapped = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/i.exec(ip);
  if (mapped) ip = mapped[1];

  const v4 = parseIPv4(ip);
  if (v4 !== null) return { version: 4, value: v4 };
  const v6 = parseIPv6(ip);
  if (v6 !== null) return { version: 6, value: v6 };
  return null;
}

export function parseCidr(raw: string): Cidr | null {
  const s = raw.trim();
  if (!s) return null;
  const [ipPart, bitsPart] = s.split("/");
  const ip = parseIp(ipPart);
  if (!ip) return null;
  const maxBits = ip.version === 4 ? 32 : 128;
  const bits = bitsPart === undefined ? maxBits : Number(bitsPart);
  if (!Number.isInteger(bits) || bits < 0 || bits > maxBits) return null;
  const mask = bits === 0 ? 0n : ((1n << BigInt(bits)) - 1n) << BigInt(maxBits - bits);
  return { version: ip.version, network: ip.value & mask, bits };
}

export function parseCidrList(raw: string | undefined): Cidr[] {
  if (!raw) return [];
  const out: Cidr[] = [];
  for (const item of raw.split(",")) {
    const c = parseCidr(item);
    if (!c) {
      throw new Error(`Geçersiz CIDR: "${item.trim()}"`);
    }
    out.push(c);
  }
  return out;
}

export function ipInCidr(ip: string, cidr: Cidr): boolean {
  const parsed = parseIp(ip);
  if (!parsed || parsed.version !== cidr.version) return false;
  const maxBits = cidr.version === 4 ? 32 : 128;
  const mask =
    cidr.bits === 0 ? 0n : ((1n << BigInt(cidr.bits)) - 1n) << BigInt(maxBits - cidr.bits);
  return (parsed.value & mask) === cidr.network;
}

export function ipInAny(ip: string, list: Cidr[]): boolean {
  return list.some((c) => ipInCidr(ip, c));
}
