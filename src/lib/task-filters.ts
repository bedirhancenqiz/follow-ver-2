import type { Prisma, TaskStatus } from "@/generated/prisma/client";
import { parseDueDate } from "@/lib/format";
import type { ProjectView } from "@/lib/view-preference";

export type TaskSort = "due" | "priority" | "updated";

export const TASK_SORTS: { value: TaskSort; label: string }[] = [
  { value: "updated", label: "Güncellenme" },
  { value: "due", label: "Bitiş tarihi" },
  { value: "priority", label: "Öncelik" },
];

export type TaskFilters = {
  /** Baslik veya kod icinde arama (SPEC.md §5.3 "Ara"). */
  q: string;
  /** "" = tumu */
  status: TaskStatus | "";
  /** "" = tumu, "me" = bana atanan, "none" = atanmamis, aksi halde kullanici id'si */
  assignee: string;
  /** "" = tumu, "mine" = uyesi oldugum birimler, "none" = birimsiz, aksi halde birim id'si */
  team: string;
  /** YYYY-MM-DD, "" = sinir yok */
  from: string;
  to: string;
  sort: TaskSort;
};

export const EMPTY_FILTERS: TaskFilters = {
  q: "",
  status: "",
  assignee: "",
  team: "",
  from: "",
  to: "",
  sort: "updated",
};

export type SearchParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

const STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"];
const SORTS: TaskSort[] = ["due", "priority", "updated"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** URL query'sini filtrelere cevirir; taninmayan degerler yok sayilir. */
export function parseTaskFilters(searchParams: SearchParams): TaskFilters {
  const status = single(searchParams.status);
  const sort = single(searchParams.sort);
  const from = single(searchParams.from);
  const to = single(searchParams.to);

  return {
    q: single(searchParams.q).slice(0, 80),
    status: STATUSES.includes(status as TaskStatus) ? (status as TaskStatus) : "",
    assignee: single(searchParams.assignee).slice(0, 40),
    team: single(searchParams.team).slice(0, 40),
    from: DATE_RE.test(from) ? from : "",
    to: DATE_RE.test(to) ? to : "",
    sort: SORTS.includes(sort as TaskSort) ? (sort as TaskSort) : "updated",
  };
}

/** Filtreleri (ve gorunumu) URL query'sine cevirir (bos degerler yazilmaz). */
export function taskFiltersToQuery(filters: TaskFilters, view?: ProjectView): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.assignee) params.set("assignee", filters.assignee);
  if (filters.team) params.set("team", filters.team);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.sort !== "updated") params.set("sort", filters.sort);
  if (view === "board") params.set("view", "board");
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function hasActiveFilters(filters: TaskFilters): boolean {
  return Boolean(
    filters.q || filters.status || filters.assignee || filters.team || filters.from || filters.to,
  );
}

export function taskWhere(
  projectId: string,
  filters: TaskFilters,
  currentUserId: string,
): Prisma.TaskWhereInput {
  const where: Prisma.TaskWhereInput = { projectId };

  if (filters.q) {
    const q = filters.q.trim();
    const asNumber = Number(q.replace(/\D/g, ""));
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      ...(q.replace(/\D/g, "") && Number.isFinite(asNumber) ? [{ number: asNumber }] : []),
    ];
  }

  if (filters.status) where.status = filters.status;

  if (filters.assignee === "none") where.assigneeId = null;
  else if (filters.assignee === "me") where.assigneeId = currentUserId;
  else if (filters.assignee) where.assigneeId = filters.assignee;

  Object.assign(where, teamWhere(filters.team, currentUserId));

  const from = filters.from ? parseDueDate(filters.from) : null;
  const to = filters.to ? parseDueDate(filters.to) : null;
  if (from || to) {
    where.dueDate = {
      ...(from ? { gte: from } : {}),
      // Bitis tarihleri UTC gece yarisinda saklanir; ust sinir o gunun tamamini kapsar.
      ...(to ? { lte: new Date(to.getTime() + 24 * 60 * 60 * 1000 - 1) } : {}),
    };
  }

  return where;
}

/** Birim filtresi (proje ve projeler-arasi gorev listeleri ortak kullanir). */
export function teamWhere(team: string, currentUserId: string): Prisma.TaskWhereInput {
  if (!team) return {};
  if (team === "none") return { teamId: null };
  if (team === "mine") return { team: { members: { some: { userId: currentUserId } } } };
  return { teamId: team };
}

export function taskOrderBy(sort: TaskSort): Prisma.TaskOrderByWithRelationInput[] {
  switch (sort) {
    case "due":
      // Bitis tarihi olmayanlar sona
      return [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "desc" }, { number: "asc" }];
    case "priority":
      // Prisma enum sirasina gore: URGENT > HIGH > MEDIUM > LOW
      return [{ priority: "desc" }, { dueDate: { sort: "asc", nulls: "last" } }, { number: "asc" }];
    default:
      return [{ updatedAt: "desc" }];
  }
}
