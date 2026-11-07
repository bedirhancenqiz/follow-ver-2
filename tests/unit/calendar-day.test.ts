import { describe, expect, it } from "vitest";
import { calendarDay, localHour } from "@/lib/format";

/** Vade hatirlatmalarinin "bugun/yarin" hesabi Istanbul saatine gore yapilir (UTC+3). */
describe("calendarDay / localHour (Europe/Istanbul)", () => {
  it("Istanbul'da gece yarisini gectiyse UTC'de dun olsa da yeni gun sayilir", () => {
    expect(calendarDay(new Date("2026-11-04T22:30:00Z")).toISOString()).toBe(
      "2026-11-05T00:00:00.000Z",
    );
  });

  it("Istanbul'da gece yarisindan once ayni gun kalir", () => {
    expect(calendarDay(new Date("2026-11-04T20:59:00Z")).toISOString()).toBe(
      "2026-11-04T00:00:00.000Z",
    );
  });

  it("sonuc bitis tarihleriyle ayni bicimde (UTC gece yarisi)", () => {
    const day = calendarDay(new Date("2026-11-04T09:15:00Z"));
    expect(day.getUTCHours()).toBe(0);
    expect(day.getUTCMinutes()).toBe(0);
  });

  it("yerel saat 0-23 araliginda doner", () => {
    expect(localHour(new Date("2026-11-04T05:00:00Z"))).toBe(8);
    expect(localHour(new Date("2026-11-04T21:00:00Z"))).toBe(0);
  });
});
