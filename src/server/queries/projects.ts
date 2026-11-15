import { prisma } from "@/lib/prisma";
import { taskOrderBy, taskWhere, type TaskFilters } from "@/lib/task-filters";
import type { ProjectView } from "@/lib/view-preference";
import { unreadCounts } from "@/server/queries/chat";

const OPEN_STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW"] as const;

/** Sol menudeki "Yeni gorev" proje secici icin hafif liste (sayim sorgusu yok). */
export async function loadMemberProjectsBasic(
  userId: string,
): Promise<{ id: string; key: string; name: string }[]> {
  const memberships = await prisma.projectMember.findMany({
    where: { userId, project: { isArchived: false } },
    select: { project: { select: { id: true, key: true, name: true } } },
    orderBy: { project: { name: "asc" } },
  });
  return memberships.map((m) => m.project);
}

/** Kullanicinin uyesi oldugu projeler (baskasinin projesi listeye girmez). */
export async function loadMyProjects(userId: string) {
  const memberships = await prisma.projectMember.findMany({
    where: { userId },
    include: {
      project: {
        select: {
          id: true,
          key: true,
          name: true,
          description: true,
          isArchived: true,
          _count: { select: { members: true, tasks: true } },
        },
      },
    },
    orderBy: [{ project: { isArchived: "asc" } }, { project: { name: "asc" } }],
  });

  const projectIds = memberships.map((m) => m.projectId);
  const openCounts = projectIds.length
    ? await prisma.task.groupBy({
        by: ["projectId"],
        where: { projectId: { in: projectIds }, status: { in: [...OPEN_STATUSES] } },
        _count: { _all: true },
      })
    : [];
  const openByProject = new Map(openCounts.map((row) => [row.projectId, row._count._all]));
  const unreadByProject = await unreadCounts(userId, projectIds);

  return memberships.map((m) => ({
    ...m.project,
    role: m.role,
    openTasks: openByProject.get(m.projectId) ?? 0,
    unreadMessages: unreadByProject.get(m.projectId) ?? 0,
  }));
}

export type ProjectListItem = Awaited<ReturnType<typeof loadMyProjects>>[number];

/** Proje ekraninin ihtiyaci olan her sey: uyeler, etiketler ve filtrelenmis gorevler. */
export async function loadProjectBoard(
  projectId: string,
  filters: TaskFilters,
  currentUserId: string,
  view: ProjectView = "list",
) {
  const where = taskWhere(projectId, filters, currentUserId);
  // Kanbanda iptal edilenler gorunmez (urun karari); durum filtresi verilmisse ona uyulur.
  if (view === "board" && !filters.status) where.status = { not: "CANCELLED" };
  // Kanban sutun ici sirasi position alanindan gelir.
  const orderBy =
    view === "board"
      ? [{ position: "asc" as const }, { number: "asc" as const }]
      : taskOrderBy(filters.sort);

  const [members, teams, tasks, totalTasks] = await Promise.all([
    prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: { select: { id: true, name: true, email: true, avatarPath: true, isActive: true } },
      },
      orderBy: [{ role: "asc" }, { user: { name: "asc" } }],
    }),
    // Birimler sistem genelidir (yonetici tanimlar); gorev formu ve filtre icin.
    prisma.team.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, color: true },
    }),
    prisma.task.findMany({
      where,
      orderBy,
      include: {
        assignee: { select: { id: true, name: true, avatarPath: true } },
        team: { select: { id: true, name: true, color: true } },
      },
      take: 200,
    }),
    prisma.task.count({ where: { projectId } }),
  ]);

  return { members, teams, tasks, totalTasks };
}

export type BoardData = Awaited<ReturnType<typeof loadProjectBoard>>;
export type BoardTask = BoardData["tasks"][number];
export type BoardMember = BoardData["members"][number];
export type BoardTeam = BoardData["teams"][number];

const ATTACHMENT_SELECT = {
  select: {
    id: true,
    fileName: true,
    mimeType: true,
    size: true,
    createdAt: true,
    uploaderId: true,
    uploader: { select: { id: true, name: true } },
  },
  orderBy: { createdAt: "asc" },
} as const;

/** Yan panelde gosterilen gorev: ekleri ve yorumlariyla birlikte. */
export async function loadTask(projectId: string, taskId: string) {
  return prisma.task.findFirst({
    where: { id: taskId, projectId },
    include: {
      assignee: { select: { id: true, name: true, avatarPath: true } },
      team: { select: { id: true, name: true, color: true } },
      createdBy: { select: { id: true, name: true } },
      tags: { include: { tag: true } },
      attachments: ATTACHMENT_SELECT,
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          author: { select: { id: true, name: true, avatarPath: true } },
          attachments: ATTACHMENT_SELECT,
        },
      },
    },
  });
}

export type TaskAttachment = TaskDetail["attachments"][number];
export type TaskComment = TaskDetail["comments"][number];

export type TaskDetail = NonNullable<Awaited<ReturnType<typeof loadTask>>>;

/** Projeye eklenebilecek (henuz uye olmayan) aktif kullanicilar. */
export async function loadAddableUsers(projectId: string) {
  return prisma.user.findMany({
    where: { isActive: true, projectMembers: { none: { projectId } } },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}

/** Mention ve atama listeleri icin projenin aktif uyeleri. */
export async function loadProjectMemberOptions(
  projectId: string,
): Promise<{ id: string; name: string }[]> {
  const members = await prisma.projectMember.findMany({
    where: { projectId, user: { isActive: true } },
    select: { user: { select: { id: true, name: true } } },
    orderBy: { user: { name: "asc" } },
  });
  return members.map((m) => m.user);
}
