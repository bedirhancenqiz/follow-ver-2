import type { TaskPriority } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { PRIORITY_LABELS } from "@/lib/labels";
import { taskDueReminderMail, type DueReminderKind } from "@/lib/mail/templates";
import { calendarDay } from "@/lib/format";
import { DUE_REMINDER_MAX_DAYS } from "@/lib/validation/projects";
import { createNotifications } from "@/server/notifications";
import { queueEmail } from "@/server/notification-preferences";

/**
 * Vadesi cok eski acik gorevler icin "gecikti" e-postasi gonderilmez; ozellik ilk acildiginda
 * aylar once gecikmis gorevler toplu e-posta yagdirmasin diye.
 */
const OVERDUE_WINDOW_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

type Candidate = {
  id: string;
  number: number;
  title: string;
  priority: TaskPriority;
  dueDate: Date | null;
  projectId: string;
  project: { key: string; name: string };
  assignee: { id: string; name: string; email: string } | null;
};

const CANDIDATE_SELECT = {
  id: true,
  number: true,
  title: true,
  priority: true,
  dueDate: true,
  projectId: true,
  project: { select: { key: true, name: true } },
  assignee: { select: { id: true, name: true, email: true } },
} as const;

/** Hatirlatma yalnizca acik, atanmis, aktif kisiye ait ve arsivlenmemis projedeki gorevlere. */
const OPEN_ASSIGNED = {
  status: { notIn: ["DONE", "CANCELLED"] as ("DONE" | "CANCELLED")[] },
  assignee: { isActive: true },
  project: { isArchived: false },
};

/**
 * Isareti atomik olarak alir: ayni vade icin isaret zaten yazildiysa 0 satir guncellenir.
 * Iki surec (veya yeniden baslayan surec) ayni gorevi ayni anda isleyemez.
 */
async function claim(kind: DueReminderKind, task: Candidate): Promise<boolean> {
  const dueDate = task.dueDate!;
  const field = kind === "dueSoon" ? "dueSoonNotifiedFor" : "overdueNotifiedFor";
  const { count } = await prisma.task.updateMany({
    where: { id: task.id, OR: [{ [field]: null }, { [field]: { not: dueDate } }] },
    data: { [field]: dueDate },
  });
  return count === 1;
}

async function remind(kind: DueReminderKind, task: Candidate, daysLeft = 1): Promise<void> {
  const assignee = task.assignee!;
  const taskRef = `${task.project.key}-${task.number}`;
  const path = `/projects/${task.projectId}/tasks/${task.id}`;

  await createNotifications([
    {
      userId: assignee.id,
      type: kind === "dueSoon" ? "DUE_SOON" : "TASK_OVERDUE",
      title:
        kind === "overdue"
          ? `${taskRef} görevinin vadesi geçti`
          : daysLeft === 1
            ? `${taskRef} görevinin vadesi yarın`
            : `${taskRef} görevinin vadesine ${daysLeft} gün kaldı`,
      body: task.title,
      link: path,
      actorId: null,
      taskId: task.id,
    },
  ]);

  // sendMail asla firlatmaz ve sonucu kendisi loglar (SMTP yoksa icerigi yazar). Isaret zaten
  // alindigi icin basarisiz gonderim tekrar denenmez (uygulama ici bildirim yine de duser).
  await queueEmail(
    assignee.id,
    kind === "dueSoon" ? "DUE_SOON" : "TASK_OVERDUE",
    { title: `${taskRef} — ${task.title}`, link: path, taskRef },
    () =>
      taskDueReminderMail({
        kind,
        to: assignee.email,
        name: assignee.name,
        projectName: task.project.name,
        taskRef,
        title: task.title,
        path,
        dueDate: task.dueDate!,
        priorityLabel: PRIORITY_LABELS[task.priority],
        daysLeft,
      }),
    {
      name: assignee.name,
      taskRef,
      taskTitle: task.title,
      projectName: task.project.name,
    },
  );
}

/**
 * Bir tur: vadesine projenin hatirlatma suresi (`Project.dueReminderDays`, 0 = kapali) kadar
 * veya daha az gun kalmis gorevler icin "vadesi yaklasiyor", vadesi gecmis acik gorevler icin
 * "vadesi geçti" (her vade icin bir kez). Sure icinde acilan veya sunucu kapaliyken esigi gecen
 * gorev de ilk turda hatirlatilir. Zamanlayici bunu periyodik cagirir; tekrar cagrilmasi guvenlidir.
 */
export async function runDueReminders(
  now = new Date(),
): Promise<{ dueSoon: number; overdue: number }> {
  const today = calendarDay(now);
  const tomorrow = new Date(today.getTime() + DAY_MS);
  const soonUntil = new Date(today.getTime() + DUE_REMINDER_MAX_DAYS * DAY_MS);
  const overdueFrom = new Date(today.getTime() - OVERDUE_WINDOW_DAYS * DAY_MS);

  const [soonInWindow, overdueInWindow] = await Promise.all([
    // Pencere en uzun secenek kadardir; projenin kendi suresi ve "gonderildi mi" bellekte suzulur.
    prisma.task.findMany({
      where: {
        ...OPEN_ASSIGNED,
        project: { isArchived: false, dueReminderDays: { gt: 0 } },
        dueDate: { gte: tomorrow, lte: soonUntil },
      },
      select: {
        ...CANDIDATE_SELECT,
        dueSoonNotifiedFor: true,
        project: { select: { key: true, name: true, dueReminderDays: true } },
      },
    }),
    // Pencere kucuk (OVERDUE_WINDOW_DAYS); "bu vade icin gonderildi mi" ayrimi bellekte yapilir.
    prisma.task.findMany({
      where: { ...OPEN_ASSIGNED, dueDate: { gte: overdueFrom, lt: today } },
      select: { ...CANDIDATE_SELECT, overdueNotifiedFor: true },
    }),
  ]);
  const daysLeftOf = (task: { dueDate: Date | null }) =>
    Math.round((task.dueDate!.getTime() - today.getTime()) / DAY_MS);
  const dueSoon = soonInWindow.filter(
    (task) =>
      daysLeftOf(task) <= task.project.dueReminderDays &&
      task.dueSoonNotifiedFor?.getTime() !== task.dueDate?.getTime(),
  );
  const overdue = overdueInWindow.filter(
    (task) => task.overdueNotifiedFor?.getTime() !== task.dueDate?.getTime(),
  );

  let sentDueSoon = 0;
  let sentOverdue = 0;
  for (const task of dueSoon) {
    if (await claim("dueSoon", task)) {
      await remind("dueSoon", task, daysLeftOf(task));
      sentDueSoon += 1;
    }
  }
  for (const task of overdue) {
    if (await claim("overdue", task)) {
      await remind("overdue", task);
      sentOverdue += 1;
    }
  }
  return { dueSoon: sentDueSoon, overdue: sentOverdue };
}
