import { describe, expect, it } from "vitest";
import { isLogoutPrefetch } from "@/server/logout-prefetch";

describe("isLogoutPrefetch", () => {
  it("Next.js prefetch GET /logout istegini yakalar", () => {
    expect(isLogoutPrefetch("GET", "/logout?_rsc=abc", { "next-router-prefetch": "1" })).toBe(true);
  });

  it("gercek cikis istegini prefetch saymaz", () => {
    expect(isLogoutPrefetch("GET", "/logout", {})).toBe(false);
    expect(isLogoutPrefetch("GET", "/logout?reason=expired", { rsc: "1" })).toBe(false);
  });

  it("baska yollari ve POST'u yok sayar", () => {
    expect(isLogoutPrefetch("GET", "/login", { "next-router-prefetch": "1" })).toBe(false);
    expect(isLogoutPrefetch("POST", "/logout", { "next-router-prefetch": "1" })).toBe(false);
  });
});
