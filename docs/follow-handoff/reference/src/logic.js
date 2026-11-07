// Follow — görünümden bağımsız hesaplamalar (saf fonksiyonlar).
// Herhangi bir altyapıya (Vue, Angular, Blazor, sunucu tarafı…) olduğu gibi taşınabilir.
import { USERS, PROJECTS, STATUS, PRIO, OWNER_COLORS, AY_KISA, TODAY } from './data.js';

export const DAY_MS = 86400000;
export const toMs = (iso) => Date.parse(iso + 'T00:00:00Z');
export const toIso = (ms) => new Date(ms).toISOString().slice(0, 10);

export const userById = (id) => USERS.find((u) => u.id === id) || USERS[0];
export const projectById = (id) => PROJECTS.find((p) => p.id === id) || PROJECTS[0];
export const taskCode = (t) => projectById(t.projectId).key + '-' + t.num;

export const isOpen = (t) => t.status !== 'DONE' && t.status !== 'CANCELLED';
export const dayDiff = (iso) =>
  Math.round((new Date(iso + 'T00:00:00') - new Date(TODAY + 'T00:00:00')) / DAY_MS);
export const isOverdue = (t) => isOpen(t) && dayDiff(t.due) < 0;

export function fmtShort(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.getDate() + ' ' + AY_KISA[d.getMonth()];
}

/** Termin etiketi: "bitti" | "bugün" | "yarın" | "N gün gecikme" | "N gün kaldı".
 *  highlight=true iken gecikmiş ve bugün olanlar vurgu rengi (accent-700) alır. */
export function dueInfo(t, highlight = true) {
  const d = dayDiff(t.due);
  let label;
  if (t.status === 'DONE') label = 'bitti';
  else if (d === 0) label = 'bugün';
  else if (d === 1) label = 'yarın';
  else if (d < 0) label = Math.abs(d) + ' gün gecikme';
  else label = d + ' gün kaldı';
  const alert = highlight && (isOverdue(t) || d === 0);
  return { label, cls: alert ? 'f-due-alert' : 'f-due-muted', short: fmtShort(t.due) };
}

export const ownerColor = (userId, mode) => {
  const c = OWNER_COLORS[userId] || OWNER_COLORS.u1;
  return mode === 'dark' ? c.dark : c.light;
};

/**
 * Takvimde bir çubuğun görünümü.
 * urgentMode: 'koyu' (acil = kişi renginin dolu koyu tonu)
 *             'desen' (acil = çapraz çizgi deseni + 2px çerçeve + ⚠)
 *             'rozet' (acil = siyah "ACİL" etiketi + 1px çerçeve)
 */
export function barLook(t, seg, { mode, urgentMode, owner }) {
  const c = ownerColor(t.assigneeId, mode);
  const u = userById(t.assigneeId);
  const urgent = t.priority === 'URGENT';
  const done = t.status === 'DONE';
  let bg = c.tint, fg = c.base, edge = c.base, shadow = 'none', weight = 600, badge = false;
  let lead = seg.left ? '◂' : '';
  if (urgent && urgentMode === 'koyu') { bg = c.base; fg = mode === 'dark' ? '#111111' : '#ffffff'; edge = 'var(--color-text)'; weight = 800; }
  if (urgent && urgentMode === 'desen') {
    bg = `repeating-linear-gradient(135deg, ${c.base}2e 0 6px, transparent 6px 12px), ${c.tint}`;
    shadow = `inset 0 0 0 2px ${c.base}`; weight = 800; lead += '⚠';
  }
  if (urgent && urgentMode === 'rozet') { badge = !seg.left; shadow = 'inset 0 0 0 1px var(--color-text)'; weight = 800; }
  let opacity = done ? 0.5 : 1;
  if (owner && owner !== t.assigneeId) opacity = 0.15;
  const code = taskCode(t);
  return {
    id: t.id, code, title: t.title, badge, lead,
    tail: (isOverdue(t) ? '⏰ ' : '') + (seg.right ? '▸' : u.ini),
    tip: `${code} · ${t.title}\n${u.name} <${u.email}>\n${fmtShort(t.start || t.due)} → ${fmtShort(t.due)} · ${PRIO[t.priority]} · ${STATUS[t.status]}`,
    style: {
      gridColumn: `${seg.col} / span ${seg.span}`,
      gridRow: seg.row,
      margin: `0 ${seg.right ? 0 : 3}px 0 ${seg.left ? 0 : 3}px`,
      borderLeftColor: edge,
      boxShadow: shadow,
      background: bg,
      color: fg,
      opacity,
    },
    titleStyle: { fontWeight: weight, textDecoration: done ? 'line-through' : 'none' },
  };
}

/**
 * Aylık Gantt yerleşimi. Ay, Pazartesi başlayan haftalara bölünür (5 veya 6 satır).
 * Her iş, [start, due] aralığının o haftaya düşen parçası kadar bir çubuktur.
 * Çakışan çubuklar, en erken boş "şeride" (lane) açgözlü yöntemle yerleştirilir:
 * önce başlangıca, eşitlikte uzun olana göre sıralanır.
 * Satır 1 gün numaralarıdır, çubuklar satır 2'den başlar.
 */
export function buildMonth(tasks, { year, month, showDone, onlyUrgent, ...look }) {
  const firstMs = Date.UTC(year, month, 1);
  const lastMs = Date.UTC(year, month + 1, 0);
  const todayMs = toMs(TODAY);
  const visible = tasks.filter((t) => t.status !== 'CANCELLED'
    && (showDone || t.status !== 'DONE')
    && (!onlyUrgent || t.priority === 'URGENT'));

  const weeks = [];
  let ws = firstMs - ((new Date(firstMs).getUTCDay() + 6) % 7) * DAY_MS;
  while (ws <= lastMs) {
    const we = ws + 6 * DAY_MS;
    const days = [];
    for (let i = 0; i < 7; i++) {
      const ms = ws + i * DAY_MS;
      const d = new Date(ms);
      const inMonth = d.getUTCMonth() === month;
      const isToday = ms === todayMs;
      days.push({
        key: ms, col: i + 1, label: String(d.getUTCDate()), inMonth, isToday,
        bg: isToday ? 'color-mix(in srgb, var(--color-accent) 10%, transparent)'
          : !inMonth ? 'var(--color-neutral-200)'
          : i >= 5 ? 'color-mix(in srgb, var(--color-text) 3%, transparent)' : 'transparent',
      });
    }
    const items = visible
      .map((t) => { const a = toMs(t.start || t.due), b = toMs(t.due); return { t, a: Math.min(a, b), b: Math.max(a, b) }; })
      .filter((x) => x.b >= ws && x.a <= we)
      .sort((x, y) => x.a - y.a || (y.b - y.a) - (x.b - x.a));
    const laneEnds = [];
    const bars = items.map((x) => {
      const a = Math.max(x.a, ws), b = Math.min(x.b, we);
      let lane = laneEnds.findIndex((e) => e < a);
      if (lane === -1) { lane = laneEnds.length; laneEnds.push(b); } else laneEnds[lane] = b;
      return barLook(x.t, {
        col: Math.round((a - ws) / DAY_MS) + 1, span: Math.round((b - a) / DAY_MS) + 1,
        row: lane + 2, left: x.a < ws, right: x.b > we,
      }, look);
    });
    weeks.push({ key: ws, days, bars });
    ws += 7 * DAY_MS;
  }
  // Ayla kesişen işler (lejant sayıları ve özet için)
  const mStart = toIso(firstMs), mEnd = toIso(lastMs);
  const monthTasks = tasks.filter((t) => t.status !== 'CANCELLED' && t.due >= mStart && (t.start || t.due) <= mEnd);
  return { weeks, monthTasks };
}
