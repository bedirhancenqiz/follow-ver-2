import { prisma } from "@/lib/prisma";
import { monthWeekWindow, type CalendarOwner, type CalendarTask } from "@/lib/calendar";
import { buildOwnerColorIndex, ownerColorVars } from "@/lib/owner-color";

/** Takvimde gosterilecek sahipler: uyelik projelerindeki tum aktif kullanicilar.
 *  Renk, kayit sirasina gore sabit atanir (SPEC.md §3.3 "oturumlar arasinda degismemeli"). */
export async function loadCalendarOwners(
  projectIds: string[],
): Promise<Map<string, CalendarOwner>> {
  if (projectIds.length === 0) return new Map();

  const rows = await prisma.projectMember.findMany({
    where: { projectId: { in: projectIds }, user: { isActive: true } },
    select: { user: { select: { id: true, name: true, email: true, createdAt: true } } },
    distinct: ["userId"],
  });
  const users = [...new Map(rows.map((r) => [r.user.id, r.user])).values()].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );
  const colorIndex = buildOwnerColorIndex(users.map((u) => u.id));

  const owners = new Map<string, CalendarOwner>();
  for (const user of users) {
    const { base, tint } = ownerColorVars(colorIndex.get(user.id) ?? 0);
    owners.set(user.id, {
      id: user.id,
      name: user.name,
      email: user.email,
      colorBase: base,
      colorTint: tint,
    });
  }
  return owners;
}

/** Ayin gosterecegi hafta araligina (Pazartesi-Pazar, tasma dahil) dusen tum gorevler.
 *  Terminsiz gorevler takvimde gosterilemez (cubugun bir ucu olmaz). */
export async function loadCalendarTasks(
  projectIds: string[],
  year: number,
  month: number,
  owners: Map<string, CalendarOwner>,
): Promise<CalendarTask[]> {
  if (projectIds.length === 0) return [];
  const { startMs, endMs } = monthWeekWindow(year, month);
  const windowStart = new Date(startMs);
  const windowEnd = new Date(endMs);

  const tasks = await prisma.task.findMany({
    where: {
      projectId: { in: projectIds },
      dueDate: { gte: windowStart, not: null },
      OR: [{ startDate: { lte: windowEnd } }, { startDate: null, dueDate: { lte: windowEnd } }],
    },
    select: {
      id: true,
      projectId: true,
      number: true,
      title: true,
      status: true,
      priority: true,
      startDate: true,
      dueDate: true,
      assigneeId: true,
      project: { select: { key: true } },
    },
  });

  return tasks.map((task) => ({
    id: task.id,
    projectId: task.projectId,
    code: `${task.project.key}-${task.number}`,
    title: task.title,
    status: task.status,
    priority: task.priority,
    startMs: (task.startDate ?? task.dueDate!).getTime(),
    dueMs: task.dueDate!.getTime(),
    assignee: task.assigneeId ? (owners.get(task.assigneeId) ?? null) : null,
  }));
}
