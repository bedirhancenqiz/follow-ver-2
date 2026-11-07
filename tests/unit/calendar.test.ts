import { describe, expect, it } from "vitest";
import { buildMonth, toMs, type CalendarTask } from "@/lib/calendar";

const OWNER = {
  id: "u1",
  name: "Elif Kaya",
  email: "elif@sirket.com.tr",
  colorBase: "#000",
  colorTint: "#fff",
};

function task(
  partial: Partial<CalendarTask> & { id: string; start: string; due: string },
): CalendarTask {
  return {
    id: partial.id,
    projectId: partial.projectId ?? "p1",
    code: partial.code ?? "SAT-1",
    title: partial.title ?? "Görev",
    status: partial.status ?? "TODO",
    priority: partial.priority ?? "MEDIUM",
    startMs: toMs(partial.start),
    dueMs: toMs(partial.due),
    assignee: partial.assignee === undefined ? OWNER : partial.assignee,
  };
}

// 2026-09: Eylul, 1'i Sali. Pazartesi baslangicli haftalar: 31 Agu - 6 Eyl, 7-13, 14-20, 21-27, 28 Eyl - 4 Eki.
const base = {
  year: 2026,
  month: 8,
  showDone: true,
  onlyUrgent: false,
  urgentMode: "koyu" as const,
  owner: null,
  todayMs: toMs("2026-09-02"),
};

describe("buildMonth", () => {
  it("ayi Pazartesi baslangicli haftalara boler (Eylul 2026 -> 5 hafta)", () => {
    const { weeks } = buildMonth([], base);
    expect(weeks).toHaveLength(5);
    expect(new Date(weeks[0].key).toISOString().slice(0, 10)).toBe("2026-08-31");
    expect(new Date(weeks[0].days[0].key).toISOString().slice(0, 10)).toBe("2026-08-31");
  });

  it("tek gunluk is dogru hucreye tek genislikte cubuk olarak duser", () => {
    const t = task({ id: "t1", start: "2026-09-02", due: "2026-09-02" });
    const { weeks } = buildMonth([t], base);
    const week = weeks[0]; // 31 Agu - 6 Eyl
    expect(week.bars).toHaveLength(1);
    expect(week.bars[0].style.gridColumn).toBe("3 / span 1"); // 2 Eylul = Carsamba = 3. sutun
  });

  it("hafta sinirini asan is iki ayri parcaya bolunur, ◂ ve ▸ ile", () => {
    const t = task({ id: "t1", start: "2026-09-04", due: "2026-09-09" }); // Cuma -> Carsamba
    const { weeks } = buildMonth([t], base);
    const week1 = weeks[0].bars[0]; // 31 Agu - 6 Eyl haftasi
    const week2 = weeks[1].bars[0]; // 7-13 Eyl haftasi
    expect(week1.tail).toBe("▸");
    expect(week2.lead).toBe("◂");
  });

  it("cakisan isler ayri seritlere (lane) yerlesir", () => {
    const a = task({ id: "a", start: "2026-09-02", due: "2026-09-04" });
    const b = task({ id: "b", start: "2026-09-02", due: "2026-09-03" });
    const { weeks } = buildMonth([a, b], base);
    const rows = weeks[0].bars.map((bar) => bar.style.gridRow);
    expect(new Set(rows).size).toBe(2); // iki farkli satir
  });

  it("ardisik (cakismayan) isler ayni seridi yeniden kullanir", () => {
    const a = task({ id: "a", start: "2026-09-02", due: "2026-09-02" });
    const b = task({ id: "b", start: "2026-09-03", due: "2026-09-03" });
    const { weeks } = buildMonth([a, b], base);
    expect(weeks[0].bars.map((bar) => bar.style.gridRow)).toEqual([2, 2]);
  });

  it("iptal edilen isler hic gosterilmez", () => {
    const t = task({ id: "t1", start: "2026-09-02", due: "2026-09-02", status: "CANCELLED" });
    const { weeks, monthTasks } = buildMonth([t], base);
    expect(weeks.flatMap((w) => w.bars)).toHaveLength(0);
    expect(monthTasks).toHaveLength(0);
  });

  it("showDone=false iken tamamlanan isler gizlenir", () => {
    const t = task({ id: "t1", start: "2026-09-02", due: "2026-09-02", status: "DONE" });
    const { weeks } = buildMonth([t], { ...base, showDone: false });
    expect(weeks.flatMap((w) => w.bars)).toHaveLength(0);
  });

  it("onlyUrgent=true iken yalniz ACIL oncelikliler kalir", () => {
    const normal = task({ id: "a", start: "2026-09-02", due: "2026-09-02", priority: "MEDIUM" });
    const urgent = task({ id: "b", start: "2026-09-03", due: "2026-09-03", priority: "URGENT" });
    const { weeks } = buildMonth([normal, urgent], { ...base, onlyUrgent: true });
    const ids = weeks.flatMap((w) => w.bars).map((bar) => bar.id);
    expect(ids).toEqual(["b"]);
  });

  it("tamamlanan is sonunda cizili ve soluk gorunur", () => {
    const t = task({ id: "t1", start: "2026-09-02", due: "2026-09-02", status: "DONE" });
    const { weeks } = buildMonth([t], base);
    const bar = weeks[0].bars[0];
    expect(bar.titleStyle.textDecoration).toBe("line-through");
    expect(bar.style.opacity).toBe(0.5);
  });

  it("termini gecmis acik is ⏰ ile isaretlenir", () => {
    const t = task({ id: "t1", start: "2026-08-31", due: "2026-08-31" });
    const { weeks } = buildMonth([t], base);
    expect(weeks[0].bars[0].tail.startsWith("⏰")).toBe(true);
  });

  it("bir kisi secilince baskalarinin cubuklari %15 opakliga iner", () => {
    const mine = task({ id: "a", start: "2026-09-02", due: "2026-09-02" });
    const others = task({
      id: "b",
      start: "2026-09-03",
      due: "2026-09-03",
      assignee: { ...OWNER, id: "u2" },
    });
    const { weeks } = buildMonth([mine, others], { ...base, owner: "u1" });
    const bars = weeks[0].bars;
    expect(bars.find((bar) => bar.id === "a")?.style.opacity).toBe(1);
    expect(bars.find((bar) => bar.id === "b")?.style.opacity).toBe(0.15);
  });

  it("bugun hucresi isaretlenir", () => {
    const { weeks } = buildMonth([], base);
    const today = weeks[0].days.find((d) => d.isToday) ?? weeks[1].days.find((d) => d.isToday);
    expect(today?.label).toBe("2");
  });
});
