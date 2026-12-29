import type { IncomingHttpHeaders } from "node:http";

/**
 * Next.js <Link> gorunen /logout adresini onceden yukler. Flight basliklari
 * route handler'da gizlendigi icin kontrol custom server'da, ham Node
 * basliklari uzerinden yapilir. Prefetch oturumu kapatmamalidir.
 */
export function isLogoutPrefetch(
  method: string | undefined,
  url: string,
  headers: IncomingHttpHeaders,
): boolean {
  if (method !== "GET" && method !== "HEAD") return false;
  const path = url.split("?")[0];
  if (path !== "/logout") return false;
  const secPurpose = headers["sec-purpose"];
  return Boolean(
    headers["next-router-prefetch"] ||
    headers["next-router-segment-prefetch"] ||
    headers.purpose === "prefetch" ||
    (typeof secPurpose === "string" && secPurpose.includes("prefetch")),
  );
}
