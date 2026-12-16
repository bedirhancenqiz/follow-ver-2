"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AccessError, assertProjectMember } from "@/lib/dal";
import {
  isAllowedRecipient,
  mailAllowedDomains,
  refreshMailConfiguredFlag,
  sendMail,
} from "@/lib/mail";
import { taskForwardMail, taskListMail, type MailTask } from "@/lib/mail/templates";
import type { MailMessage } from "@/lib/mail/types";
import {
  TASK_EMAIL_MAX_RECIPIENTS,
  emailTaskSchema,
  SMTP_NOT_CONFIGURED,
  emailTasksSchema,
} from "@/lib/validation/task-email";
import { logActivity } from "@/server/activity";
import {
  TASK_EMAIL_RULE,
  checkRateLimit,
  logRateLimited,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";
import { loadMailTasks } from "@/server/task-mail";
import { log } from "@/lib/log";

export type TaskEmailState = {
  ok?: boolean;
  error?: string;
  message?: string;
  /** Her yanitta degisir: form bu anahtarla yeniden kurulur (React 19 formu sifirlar). */
  stamp?: number;
  /** Hata halinde yazilanlar geri verilir ki kaybolmasin. */
  values?: { memberIds: string[]; addresses: string; note: string };
};

type Raw = { memberIds: string[]; addresses: string; note: string };

function rawOf(formData: FormData): Raw {
  return {
    memberIds: formData.getAll("memberIds").map(String),
    addresses: String(formData.get("addresses") ?? ""),
    note: String(formData.get("note") ?? ""),
  };
}

function fail(error: string, values?: Raw): TaskEmailState {
  return { error, stamp: Date.now(), values };
}

/**
 * Alicilari cozer: secilen uyeler projenin AKTIF uyesi olmali (yabanci id sessizce
 * kabul edilmez), serbest adresler MAIL_ALLOWED_DOMAINS ile sinirlanabilir.
 * Ayni adres iki kez yazilsa da tek e-posta gider.
 */
async function resolveRecipients(
  projectId: string,
  memberIds: string[],
  addresses: string[],
): Promise<{ recipients: { email: string; label: string }[] } | { error: string }> {
  const members =
    memberIds.length > 0
      ? await prisma.projectMember.findMany({
          where: { projectId, userId: { in: memberIds }, user: { isActive: true } },
          select: { user: { select: { id: true, email: true, name: true } } },
        })
      : [];
  if (members.length !== new Set(memberIds).size) {
    return { error: "Seçilen kişilerden biri bu projenin aktif üyesi değil." };
  }

  const domains = await mailAllowedDomains();
  const blocked = addresses.filter((address) => !isAllowedRecipient(address, domains));
  if (blocked.length > 0) {
    return {
      error: `Yalnızca şirket adreslerine gönderilebilir (${domains.join(", ")}). İzin verilmeyen: ${blocked.join(", ")}`,
    };
  }

  const byEmail = new Map<string, string>();
  for (const { user } of members) byEmail.set(user.email.toLowerCase(), user.name);
  for (const address of addresses) if (!byEmail.has(address)) byEmail.set(address, address);

  const recipients = [...byEmail].map(([email, label]) => ({ email, label }));
  if (recipients.length === 0) return { error: "En az bir alıcı seçin veya adres yazın." };
  if (recipients.length > TASK_EMAIL_MAX_RECIPIENTS) {
    return { error: `Tek seferde en fazla ${TASK_EMAIL_MAX_RECIPIENTS} alıcıya gönderilebilir.` };
  }
  return { recipients };
}

/**
 * Her aliciya AYRI e-posta gider: alicilar birbirinin adresini gormez.
 * Sonuc kullaniciya kac kisiye ulastigini soyler; kismi hata gonderimi geri almaz.
 */
async function deliver(
  recipients: { email: string; label: string }[],
  build: (to: string) => MailMessage,
): Promise<{ sent: string[]; failed: string[] }> {
  const sent: string[] = [];
  const failed: string[] = [];
  for (const recipient of recipients) {
    const result = await sendMail(build(recipient.email));
    (result.sent ? sent : failed).push(recipient.label);
  }
  return { sent, failed };
}

function resultMessage(sent: string[], failed: string[]): TaskEmailState {
  if (sent.length === 0) {
    return { error: "E-posta gönderilemedi. Daha sonra tekrar deneyin.", stamp: Date.now() };
  }
  const message =
    failed.length === 0
      ? `E-posta gönderildi: ${sent.join(", ")}`
      : `Gönderildi: ${sent.join(", ")}. Gönderilemedi: ${failed.join(", ")}`;
  return { ok: true, message, stamp: Date.now() };
}

/** Ortak on kontroller: SMTP, hiz siniri. Proje yetkisi cagiranda dogrulanir. */
async function preflight(userId: string): Promise<string | null> {
  if (!(await refreshMailConfiguredFlag())) return SMTP_NOT_CONFIGURED;
  const key = `task-email:${userId}`;
  const limit = checkRateLimit(key, TASK_EMAIL_RULE);
  if (!limit.ok) {
    logRateLimited("task-email", key);
    return tooManyAttemptsMessage(limit.retryAfterSeconds);
  }
  return null;
}

/**
 * Gorev detayindan "E-posta olarak gönder". Gorevi gorebilen her uye gonderebilir
 * (arsivli projede de: gonderim projeyi degistirmez, yalnizca icerigi okur).
 */
export async function emailTaskAction(
  _prev: TaskEmailState,
  formData: FormData,
): Promise<TaskEmailState> {
  const raw = rawOf(formData);
  const parsed = emailTaskSchema.safeParse({ ...raw, taskId: formData.get("taskId") ?? "" });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz bilgiler.", raw);

  try {
    const task = await prisma.task.findUnique({
      where: { id: parsed.data.taskId },
      select: { id: true, projectId: true },
    });
    if (!task) return fail("Görev bulunamadı.", raw);
    const { user } = await assertProjectMember(task.projectId);

    const resolved = await resolveRecipients(
      task.projectId,
      parsed.data.memberIds,
      parsed.data.addresses,
    );
    if ("error" in resolved) return fail(resolved.error, raw);

    const blocked = await preflight(user.id);
    if (blocked) return fail(blocked, raw);

    const [mailTask] = await loadMailTasks(task.projectId, [task.id]);
    if (!mailTask) return fail("Görev bulunamadı.", raw);

    const { sent, failed } = await deliver(resolved.recipients, (to) =>
      taskForwardMail({ to, senderName: user.name, note: parsed.data.note, task: mailTask }),
    );
    if (sent.length > 0) {
      await logActivity({
        actorId: user.id,
        action: "TASK_EMAILED",
        projectId: task.projectId,
        taskId: task.id,
        meta: { subject: sent.join(", ") },
      });
      revalidatePath(`/projects/${task.projectId}`);
    }
    return resultMessage(sent, failed);
  } catch (err) {
    if (err instanceof AccessError) return fail(err.message, raw);
    throw err;
  }
}

/** Listeden toplu gonderim: secilen gorevler (ayni projeden) tek e-postada tablo halinde. */
export async function emailTasksAction(
  _prev: TaskEmailState,
  formData: FormData,
): Promise<TaskEmailState> {
  const raw = rawOf(formData);
  const parsed = emailTasksSchema.safeParse({
    ...raw,
    projectId: formData.get("projectId") ?? "",
    taskIds: [...new Set(formData.getAll("taskIds").map(String))],
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz bilgiler.", raw);
  const { projectId, taskIds } = parsed.data;

  try {
    const { user, project } = await assertProjectMember(projectId);

    // Baska projenin gorev id'si sorguda elenir; sayi tutmuyorsa istek reddedilir.
    const tasks: MailTask[] = await loadMailTasks(projectId, taskIds);
    if (tasks.length !== taskIds.length)
      return fail("Seçilen görevlerden biri bu projede değil.", raw);

    const resolved = await resolveRecipients(
      projectId,
      parsed.data.memberIds,
      parsed.data.addresses,
    );
    if ("error" in resolved) return fail(resolved.error, raw);

    const blocked = await preflight(user.id);
    if (blocked) return fail(blocked, raw);

    const { sent, failed } = await deliver(resolved.recipients, (to) =>
      taskListMail({
        to,
        senderName: user.name,
        note: parsed.data.note,
        projectName: project.name,
        tasks,
      }),
    );
    if (sent.length > 0) {
      const subject = sent.join(", ");
      await logActivity(
        taskIds.map((taskId) => ({
          actorId: user.id,
          action: "TASK_EMAILED" as const,
          projectId,
          taskId,
          meta: { subject },
        })),
      );
      log.info("görevler e-posta ile gönderildi", {
        projectId,
        tasks: taskIds.length,
        sent: sent.length,
      });
      revalidatePath(`/projects/${projectId}`);
    }
    return resultMessage(sent, failed);
  } catch (err) {
    if (err instanceof AccessError) return fail(err.message, raw);
    throw err;
  }
}
