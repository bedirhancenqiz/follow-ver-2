import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { extractMentionIds } from "@/lib/mentions";

/**
 * "@Ali raporu hazırla": metinde etiketlenen ilk aktif proje uyesi. Atanan secilmemis
 * gorevde atanacak kisiyi belirler; uye olmayan veya pasif kisiler atlanir.
 */
export async function firstMentionedMember(
  projectId: string,
  text: string | null,
): Promise<string | null> {
  const ids = extractMentionIds(text ?? "");
  if (ids.length === 0) return null;
  const members = await prisma.projectMember.findMany({
    where: { projectId, userId: { in: ids }, user: { isActive: true } },
    select: { userId: true },
  });
  const memberIds = new Set(members.map((member) => member.userId));
  return ids.find((id) => memberIds.has(id)) ?? null;
}

export type NewTaskInput = {
  projectId: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  teamId?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  startDate: Date | null;
  dueDate: Date | null;
  createdById: string;
  completedAt: Date | null;
  tags: string[];
};

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

/**
 * Gorev numarasi proje icinde sirali ilerler, kanban sirasi da sutunun sonuna eklenir.
 * Ayni anda iki gorev acilirsa @@unique([projectId, number]) devreye girer; birkac kez denenir.
 */
export async function createTaskWithNextNumber(
  input: NewTaskInput,
  attempt = 0,
): Promise<{ id: string; number: number; dueDate: Date | null }> {
  const [last, lastInColumn] = await Promise.all([
    prisma.task.findFirst({
      where: { projectId: input.projectId },
      orderBy: { number: "desc" },
      select: { number: true },
    }),
    prisma.task.findFirst({
      where: { projectId: input.projectId, status: input.status },
      orderBy: { position: "desc" },
      select: { position: true },
    }),
  ]);

  try {
    return await prisma.task.create({
      data: {
        projectId: input.projectId,
        number: (last?.number ?? 0) + 1,
        position: (lastInColumn?.position ?? 0) + 1,
        title: input.title,
        description: input.description,
        assigneeId: input.assigneeId,
        teamId: input.teamId ?? null,
        status: input.status,
        priority: input.priority,
        // Baslangic terminden sonraysa terminle esitlenir (SPEC.md §5.7).
        startDate:
          input.startDate && input.dueDate && input.startDate > input.dueDate
            ? input.dueDate
            : input.startDate,
        dueDate: input.dueDate,
        createdById: input.createdById,
        completedAt: input.completedAt,
        tags: { create: input.tags.map((tagId) => ({ tagId })) },
      },
      select: { id: true, number: true, dueDate: true },
    });
  } catch (err) {
    if (attempt < 3 && isUniqueViolation(err)) return createTaskWithNextNumber(input, attempt + 1);
    throw err;
  }
}
