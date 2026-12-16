import type { NotificationType, TaskPriority } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { excerpt, extractMentionIds } from "@/lib/mentions";
import {
  taskAssignedMail,
  taskCreatedMail,
  taskStatusChangedMail,
  mentionedMail,
  type MailTask,
} from "@/lib/mail/templates";
import { loadMailTasks } from "@/server/task-mail";
import { PRIORITY_LABELS } from "@/lib/labels";
import { emitNotification } from "@/server/realtime";
import { queueEmail } from "@/server/notification-preferences";

type NewNotification = {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  link: string;
  actorId?: string | null;
  taskId?: string | null;
};

/**
 * Tek giris noktasi: bildirimleri yazar ve alicilarin kisisel odalarina haber verir.
 * Kendi islemi icin bildirim yazilmaz (actorId ayiklanir), pasif kullanici da alamaz.
 */
export async function createNotifications(items: NewNotification[]): Promise<void> {
  const wanted = items.filter((item) => item.userId !== item.actorId);
  if (wanted.length === 0) return;

  const active = await prisma.user.findMany({
    where: { id: { in: [...new Set(wanted.map((item) => item.userId))] }, isActive: true },
    select: { id: true },
  });
  const activeIds = new Set(active.map((user) => user.id));
  const rows = wanted.filter((item) => activeIds.has(item.userId));
  if (rows.length === 0) return;

  await prisma.notification.createMany({
    data: rows.map((row) => ({
      userId: row.userId,
      type: row.type,
      title: row.title,
      body: row.body ?? null,
      link: row.link,
      actorId: row.actorId ?? null,
      taskId: row.taskId ?? null,
    })),
  });

  emitNotification(
    rows.map((row) => row.userId),
    rows[0].actorId ?? null,
  );
}

/** Metinde etiketlenen (ve projeye uye olan) kisilere bildirim yazar. */
export async function notifyMentions(opts: {
  text: string;
  actor: { id: string; name: string };
  projectId: string;
  /** Bildirim basligi, ör. "Ali sizi GENEL-3 görevinde etiketledi". */
  title: string;
  link: string;
  taskId?: string;
  /** Duzenlemede yalnizca yeni eklenen mention'lar bildirim alsin diye. */
  alreadyMentioned?: string[];
}): Promise<void> {
  const previous = new Set(opts.alreadyMentioned ?? []);
  const ids = extractMentionIds(opts.text).filter(
    (id) => id !== opts.actor.id && !previous.has(id),
  );
  if (ids.length === 0) return;

  // Yalnizca projenin aktif uyeleri bildirim alir.
  const members = await prisma.projectMember.findMany({
    where: { projectId: opts.projectId, userId: { in: ids }, user: { isActive: true } },
    select: { userId: true, user: { select: { email: true, name: true } } },
  });
  if (members.length === 0) return;

  await createNotifications(
    members.map((member) => ({
      userId: member.userId,
      type: "MENTIONED" as const,
      title: opts.title,
      body: excerpt(opts.text),
      link: opts.link,
      actorId: opts.actor.id,
      taskId: opts.taskId,
    })),
  );

  const snippet = excerpt(opts.text);
  await Promise.all(
    members.map((member) =>
      queueEmail(member.userId, "MENTIONED", { title: opts.title, link: opts.link }, () =>
        mentionedMail({
          to: member.user.email,
          name: member.user.name,
          actorName: opts.actor.name,
          excerpt: snippet,
          path: opts.link,
        }),
      ),
    ),
  );
}

/** Gorev atandiginda atanan kisiye. */
export async function notifyTaskAssigned(opts: {
  assigneeId: string;
  actor: { id: string; name: string };
  projectId: string;
  taskId: string;
  taskRef: string;
  title: string;
}): Promise<void> {
  await createNotifications([
    {
      userId: opts.assigneeId,
      type: "TASK_ASSIGNED",
      title: `${opts.actor.name} size bir görev atadı`,
      body: `${opts.taskRef} — ${opts.title}`,
      link: `/projects/${opts.projectId}/tasks/${opts.taskId}`,
      actorId: opts.actor.id,
      taskId: opts.taskId,
    },
  ]);
}

/**
 * Atama: uygulama ici bildirim + atama e-postasi. Gorev formu da sohbetten gorev olusturma da
 * bunu cagirir. Kendine atamada hicbiri gonderilmez.
 */
export async function notifyAssignee(opts: {
  assigneeId: string;
  actorId: string;
  actorName: string;
  projectId: string;
  projectName: string;
  taskId: string;
  taskRef: string;
  title: string;
  dueDate: Date | null;
  priority: TaskPriority;
}): Promise<void> {
  if (opts.assigneeId === opts.actorId) return;
  const assignee = await prisma.user.findUnique({
    where: { id: opts.assigneeId },
    select: { email: true, name: true, isActive: true },
  });
  if (!assignee?.isActive) return;

  await notifyTaskAssigned({
    assigneeId: opts.assigneeId,
    actor: { id: opts.actorId, name: opts.actorName },
    projectId: opts.projectId,
    taskId: opts.taskId,
    taskRef: opts.taskRef,
    title: opts.title,
  });

  const path = `/projects/${opts.projectId}/tasks/${opts.taskId}`;
  await queueEmail(
    opts.assigneeId,
    "TASK_ASSIGNED",
    { title: `${opts.taskRef} — ${opts.title}`, link: path, taskRef: opts.taskRef },
    async () => {
      // Atama e-postasi gorevin tam icerigini tasir (aciklama, tarihler, etiketler). Gorev
      // ayni istek icinde olusturuldugu icin bulunamamasi beklenmez; yine de asgari icerikle gider.
      const [loaded] = await loadMailTasks(opts.projectId, [opts.taskId]);
      const task: MailTask = loaded ?? {
        ref: opts.taskRef,
        title: opts.title,
        projectName: opts.projectName,
        statusLabel: "—",
        priorityLabel: PRIORITY_LABELS[opts.priority],
        assigneeName: assignee.name,
        teamName: null,
        startDate: null,
        dueDate: opts.dueDate,
        tags: [],
        description: null,
        path,
      };
      return taskAssignedMail({
        to: assignee.email,
        name: assignee.name,
        assignerName: opts.actorName,
        task,
      });
    },
    {
      name: assignee.name,
      assignerName: opts.actorName,
      taskRef: opts.taskRef,
      taskTitle: opts.title,
      projectName: opts.projectName,
    },
  );
}

/** Yeni görev açıldığında proje sahiplerine (olusturan haric) e-posta. */
export async function notifyOwnersNewTask(opts: {
  actorId: string;
  actorName: string;
  projectId: string;
  projectName: string;
  taskId: string;
  taskRef: string;
  title: string;
}): Promise<void> {
  const owners = await prisma.projectMember.findMany({
    where: {
      projectId: opts.projectId,
      role: "OWNER",
      userId: { not: opts.actorId },
      user: { isActive: true },
    },
    select: { userId: true, user: { select: { email: true, name: true } } },
  });
  if (owners.length === 0) return;

  const path = `/projects/${opts.projectId}/tasks/${opts.taskId}`;
  await createNotifications(
    owners.map((o) => ({
      userId: o.userId,
      type: "TASK_ASSIGNED" as const,
      title: `${opts.actorName} yeni görev açtı`,
      body: `${opts.taskRef} — ${opts.title}`,
      link: path,
      actorId: opts.actorId,
      taskId: opts.taskId,
    })),
  );

  const [loaded] = await loadMailTasks(opts.projectId, [opts.taskId]);
  await Promise.all(
    owners.map((o) =>
      queueEmail(
        o.userId,
        "TASK_ASSIGNED",
        { title: `${opts.taskRef} — ${opts.title}`, link: path, taskRef: opts.taskRef },
        () => {
          const task: MailTask =
            loaded ??
            ({
              ref: opts.taskRef,
              title: opts.title,
              projectName: opts.projectName,
              statusLabel: "Yeni",
              priorityLabel: "—",
              assigneeName: null,
              teamName: null,
              startDate: null,
              dueDate: null,
              tags: [],
              description: null,
              path,
            } as MailTask);
          return taskCreatedMail({
            to: o.user.email,
            name: o.user.name,
            actorName: opts.actorName,
            task,
          });
        },
        {
          name: o.user.name,
          actorName: opts.actorName,
          taskRef: opts.taskRef,
          taskTitle: opts.title,
          projectName: opts.projectName,
        },
        "TASK_CREATED",
      ),
    ),
  );
}

/**
 * Birime atama: birimin AKTIF ve projeye UYE olan kisilerine uygulama ici bildirim + e-posta.
 * Projeye uye olmayan birim uyesi gorevi goremez (yetki kurali), bu yuzden bildirim de almaz.
 * Islemi yapan ve `exclude` (ör. gorevin atanan kisisi, kendi bildirimini zaten aldi) ayiklanir.
 * Bildirilen kullanici id'lerini dondurur (mention bildirimi tekrarlanmasin diye).
 */
export async function notifyTeam(opts: {
  teamId: string;
  teamName: string;
  actorId: string;
  actorName: string;
  projectId: string;
  projectName: string;
  taskId: string;
  taskRef: string;
  title: string;
  exclude?: string[];
}): Promise<string[]> {
  const skip = new Set([opts.actorId, ...(opts.exclude ?? [])]);
  const members = await prisma.teamMember.findMany({
    where: {
      teamId: opts.teamId,
      user: { isActive: true, projectMembers: { some: { projectId: opts.projectId } } },
    },
    select: { user: { select: { id: true, email: true, name: true } } },
  });
  const recipients = members.map((m) => m.user).filter((user) => !skip.has(user.id));
  if (recipients.length === 0) return [];

  const path = `/projects/${opts.projectId}/tasks/${opts.taskId}`;
  await createNotifications(
    recipients.map((user) => ({
      userId: user.id,
      type: "TASK_ASSIGNED" as const,
      title: `${opts.actorName}, ${opts.teamName} birimine bir görev atadı`,
      body: `${opts.taskRef} — ${opts.title}`,
      link: path,
      actorId: opts.actorId,
      taskId: opts.taskId,
    })),
  );

  for (const user of recipients) {
    await queueEmail(
      user.id,
      "TASK_ASSIGNED",
      {
        title: `${opts.taskRef} — ${opts.title} (${opts.teamName})`,
        link: path,
        taskRef: opts.taskRef,
      },
      async () => {
        const [task] = await loadMailTasks(opts.projectId, [opts.taskId]);
        return taskAssignedMail({
          to: user.email,
          name: user.name,
          assignerName: opts.actorName,
          teamName: opts.teamName,
          task: task ?? {
            ref: opts.taskRef,
            title: opts.title,
            projectName: opts.projectName,
            statusLabel: "—",
            priorityLabel: "—",
            assigneeName: null,
            teamName: opts.teamName,
            startDate: null,
            dueDate: null,
            tags: [],
            description: null,
            path,
          },
        });
      },
    );
  }
  return recipients.map((user) => user.id);
}

/** Kullanicinin ustunde oldugu gorevin durumu baskasi tarafindan degistiginde. */
export async function notifyTaskStatusChanged(opts: {
  assigneeId: string | null;
  actor: { id: string; name: string };
  projectId: string;
  taskId: string;
  taskRef: string;
  title: string;
  statusLabel: string;
}): Promise<void> {
  if (!opts.assigneeId || opts.assigneeId === opts.actor.id) return;
  const path = `/projects/${opts.projectId}/tasks/${opts.taskId}`;
  await createNotifications([
    {
      userId: opts.assigneeId,
      type: "TASK_STATUS_CHANGED",
      title: `${opts.actor.name} görevin durumunu değiştirdi: ${opts.statusLabel}`,
      body: `${opts.taskRef} — ${opts.title}`,
      link: path,
      actorId: opts.actor.id,
      taskId: opts.taskId,
    },
  ]);

  const assignee = await prisma.user.findUnique({
    where: { id: opts.assigneeId },
    select: { email: true, name: true, isActive: true },
  });
  if (!assignee?.isActive) return;

  await queueEmail(
    opts.assigneeId,
    "TASK_STATUS_CHANGED",
    { title: `${opts.taskRef} — ${opts.title}`, link: path, taskRef: opts.taskRef },
    () =>
      taskStatusChangedMail({
        to: assignee.email,
        name: assignee.name,
        actorName: opts.actor.name,
        taskRef: opts.taskRef,
        title: opts.title,
        statusLabel: opts.statusLabel,
        path,
      }),
  );
}
