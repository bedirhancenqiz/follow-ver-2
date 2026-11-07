import type { ActivityAction } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { log } from "@/lib/log";
import type { ActivityMeta } from "@/lib/activity";

export type ActivityEntry = {
  actorId: string;
  action: ActivityAction;
  projectId?: string | null;
  taskId?: string | null;
  meta?: ActivityMeta | null;
};

/**
 * Aktivite kaydinin tek giris noktasi. Kayit tutmak asil islemi bloklamamalidir:
 * yazma hatasi log'a dusulur, cagiran mutasyon basarisiz olmaz.
 */
export async function logActivity(entries: ActivityEntry | ActivityEntry[]): Promise<void> {
  const rows = Array.isArray(entries) ? entries : [entries];
  if (rows.length === 0) return;

  try {
    await prisma.activityLog.createMany({
      data: rows.map((row) => ({
        actorId: row.actorId,
        action: row.action,
        projectId: row.projectId ?? null,
        taskId: row.taskId ?? null,
        meta: row.meta ?? undefined,
      })),
    });
  } catch (err) {
    log.error("aktivite kaydı yazılamadı", { err });
  }
}

/** Iki degeri karsilastirip degistiyse alan kaydi uretir, degismediyse null. */
export function fieldChange(
  field: string,
  from: string | null | undefined,
  to: string | null | undefined,
): ActivityMeta | null {
  const a = from ?? null;
  const b = to ?? null;
  if (a === b) return null;
  return { field, from: a, to: b };
}
