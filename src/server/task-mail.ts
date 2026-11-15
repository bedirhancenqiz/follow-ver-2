import { prisma } from "@/lib/prisma";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/lib/labels";
import { mentionsToPlainText } from "@/lib/mentions";
import type { MailTask } from "@/lib/mail/templates";

/**
 * E-postaya giden gorev icerigini yukler (atama e-postasi ve manuel gonderim ortak kullanir).
 * Yetki kontrolu YAPMAZ: cagiran, gorevlerin projesine erisimi zaten dogrulamis olmalidir.
 * `projectId` sorguya girer, boylece baska projenin gorev id'si sessizce elenir.
 * Donen sira, verilen `taskIds` sirasidir.
 */
export async function loadMailTasks(projectId: string, taskIds: string[]): Promise<MailTask[]> {
  if (taskIds.length === 0) return [];
  const rows = await prisma.task.findMany({
    where: { projectId, id: { in: taskIds } },
    select: {
      id: true,
      number: true,
      title: true,
      description: true,
      status: true,
      priority: true,
      startDate: true,
      dueDate: true,
      assignee: { select: { name: true } },
      team: { select: { name: true } },
      project: { select: { key: true, name: true } },
      tags: { select: { tag: { select: { name: true } } } },
    },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return taskIds.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    return [
      {
        ref: `${row.project.key}-${row.number}`,
        title: row.title,
        projectName: row.project.name,
        statusLabel: STATUS_LABELS[row.status],
        priorityLabel: PRIORITY_LABELS[row.priority],
        assigneeName: row.assignee?.name ?? null,
        teamName: row.team?.name ?? null,
        startDate: row.startDate,
        dueDate: row.dueDate,
        tags: row.tags.map(({ tag }) => tag.name),
        description: row.description ? mentionsToPlainText(row.description) : null,
        path: `/projects/${projectId}/tasks/${row.id}`,
      },
    ];
  });
}
