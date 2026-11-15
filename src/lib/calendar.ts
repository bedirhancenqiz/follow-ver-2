// Takvim (aylık Gantt) — SPEC.md §5.1, reference/src/logic.js'den birebir taşındı.
// Saf fonksiyonlar: DB/istek bağımlılığı yok, istemci veya sunucuda kullanılabilir.
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";

export const DAY_MS = 86400000;

export const AYLAR = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];
export const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

export type CalendarOwner = {
  id: string;
  name: string;
  email: string;
  colorBase: string;
  colorTint: string;
};

export type CalendarTask = {
  id: string;
  projectId: string;
  code: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** UTC gece yarısı (ms). Başlangıç yoksa termin ile aynıdır. */
  startMs: number;
  dueMs: number;
  assignee: CalendarOwner | null;
};

export function toMs(iso: string): number {
  return Date.parse(iso + "T00:00:00Z");
}

/** buildMonth'un ciziecegi ilk ve son haftanin sinirlari (ms, UTC gece yarisi).
 *  Sorgu katmani bu araliktaki gorevleri ceker; buildMonth kendi ici hesabi tekrarlar. */
export function monthWeekWindow(year: number, month: number): { startMs: number; endMs: number } {
  const firstMs = Date.UTC(year, month, 1);
  const lastMs = Date.UTC(year, month + 1, 0);
  const leadGap = (new Date(firstMs).getUTCDay() + 6) % 7;
  const trailGap = 6 - ((new Date(lastMs).getUTCDay() + 6) % 7);
  return { startMs: firstMs - leadGap * DAY_MS, endMs: lastMs + trailGap * DAY_MS };
}

export const isOpenCal = (t: CalendarTask) => t.status !== "DONE" && t.status !== "CANCELLED";

export function dayDiffMs(dueMs: number, todayMs: number): number {
  return Math.round((dueMs - todayMs) / DAY_MS);
}

export function isOverdueCal(t: CalendarTask, todayMs: number): boolean {
  return isOpenCal(t) && dayDiffMs(t.dueMs, todayMs) < 0;
}

type BarSeg = { col: number; span: number; row: number; left: boolean; right: boolean };

export type Bar = {
  id: string;
  projectId: string;
  code: string;
  title: string;
  lead: string;
  tail: string;
  tip: string;
  style: {
    gridColumn: string;
    gridRow: number;
    margin: string;
    borderLeftColor: string;
    background: string;
    color: string;
    opacity: number;
  };
  titleStyle: { fontWeight: number; textDecoration: string };
};

/**
 * Takvimde bir çubuğun görünümü. Acil işler kişi renginin dolu koyu tonuyla çizilir.
 */
export function barLook(
  t: CalendarTask,
  seg: BarSeg,
  opts: { owner: string | null; todayMs: number },
): Bar {
  const c = t.assignee;
  const base = c?.colorBase ?? "var(--color-neutral-500)";
  const tint = c?.colorTint ?? "var(--color-neutral-200)";
  const urgent = t.priority === "URGENT";
  const done = t.status === "DONE";
  let bg: string = tint;
  let fg = base;
  let edge = base;
  let weight = 600;
  const lead = seg.left ? "◂" : "";

  if (urgent) {
    bg = base;
    // SPEC.md §5.1: aydinlikta #fff, karanlikta #111 — ikisi de color-bg'ye esdeger.
    fg = "var(--color-bg)";
    edge = "var(--color-text)";
    weight = 800;
  }

  let opacity = done ? 0.5 : 1;
  if (opts.owner && opts.owner !== c?.id) opacity = 0.15;

  const tip = c
    ? `${t.code} · ${t.title}\n${c.name} <${c.email}>`
    : `${t.code} · ${t.title}\nAtanmamış`;

  return {
    id: t.id,
    projectId: t.projectId,
    code: t.code,
    title: t.title,
    lead,
    tail: (isOverdueCal(t, opts.todayMs) ? "⏰ " : "") + (seg.right ? "▸" : ""),
    tip,
    style: {
      gridColumn: `${seg.col} / span ${seg.span}`,
      gridRow: seg.row,
      margin: `0 ${seg.right ? 0 : 3}px 0 ${seg.left ? 0 : 3}px`,
      borderLeftColor: edge,
      background: bg,
      color: fg,
      opacity,
    },
    titleStyle: { fontWeight: weight, textDecoration: done ? "line-through" : "none" },
  };
}

export type CalendarDay = {
  key: number;
  col: number;
  label: string;
  inMonth: boolean;
  isToday: boolean;
  bg: string;
};

export type CalendarWeek = { key: number; days: CalendarDay[]; bars: Bar[] };

export type MonthView = { weeks: CalendarWeek[]; monthTasks: CalendarTask[] };

/**
 * Aylık Gantt yerleşimi. Ay, Pazartesi başlayan haftalara bölünür (5 veya 6 satır).
 * Her iş, [start, due] aralığının o haftaya düşen parçası kadar bir çubuktur.
 * Çakışan çubuklar, en erken boş "şeride" (lane) açgözlü yöntemle yerleştirilir.
 */
export function buildMonth(
  tasks: CalendarTask[],
  opts: {
    year: number;
    month: number;
    showDone: boolean;
    onlyUrgent: boolean;
    owner: string | null;
    todayMs: number;
  },
): MonthView {
  const firstMs = Date.UTC(opts.year, opts.month, 1);
  const lastMs = Date.UTC(opts.year, opts.month + 1, 0);

  const visible = tasks.filter(
    (t) =>
      t.status !== "CANCELLED" &&
      (opts.showDone || t.status !== "DONE") &&
      (!opts.onlyUrgent || t.priority === "URGENT"),
  );

  const weeks: CalendarWeek[] = [];
  let ws = firstMs - ((new Date(firstMs).getUTCDay() + 6) % 7) * DAY_MS;
  while (ws <= lastMs) {
    const we = ws + 6 * DAY_MS;
    const days: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      const ms = ws + i * DAY_MS;
      const d = new Date(ms);
      const inMonth = d.getUTCMonth() === opts.month;
      const isToday = ms === opts.todayMs;
      days.push({
        key: ms,
        col: i + 1,
        label: String(d.getUTCDate()),
        inMonth,
        isToday,
        bg: isToday
          ? "color-mix(in srgb, var(--color-accent) 10%, transparent)"
          : !inMonth
            ? "var(--color-neutral-200)"
            : i >= 5
              ? "color-mix(in srgb, var(--color-text) 3%, transparent)"
              : "transparent",
      });
    }

    const items = visible
      .map((t) => ({ t, a: Math.min(t.startMs, t.dueMs), b: Math.max(t.startMs, t.dueMs) }))
      .filter((x) => x.b >= ws && x.a <= we)
      .sort((x, y) => x.a - y.a || y.b - y.a - (x.b - x.a));
    const laneEnds: number[] = [];
    const bars = items.map((x) => {
      const a = Math.max(x.a, ws);
      const b = Math.min(x.b, we);
      let lane = laneEnds.findIndex((e) => e < a);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(b);
      } else laneEnds[lane] = b;
      return barLook(
        x.t,
        {
          col: Math.round((a - ws) / DAY_MS) + 1,
          span: Math.round((b - a) / DAY_MS) + 1,
          row: lane + 2,
          left: x.a < ws,
          right: x.b > we,
        },
        { owner: opts.owner, todayMs: opts.todayMs },
      );
    });
    weeks.push({ key: ws, days, bars });
    ws += 7 * DAY_MS;
  }

  const mStartIso = new Date(firstMs).toISOString().slice(0, 10);
  const mEndIso = new Date(lastMs).toISOString().slice(0, 10);
  const monthTasks = tasks.filter(
    (t) =>
      t.status !== "CANCELLED" &&
      new Date(t.dueMs).toISOString().slice(0, 10) >= mStartIso &&
      new Date(t.startMs).toISOString().slice(0, 10) <= mEndIso,
  );

  return { weeks, monthTasks };
}
