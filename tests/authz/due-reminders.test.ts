import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it } from "vitest";

// Gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import { runDueReminders } from "@/server/due-reminders";

/**
 * Vade hatirlatmalari: atanan kisiye vadeye 1 gun kala ve vade gecince, her vade icin bir kez.
 * Saat sabit: 2026-11-04 12:00 Istanbul (bugun = 4 Kasim, yarin = 5 Kasim).
 * Fixture: taskA proje A'da, atanan bob.
 */

let world: Seeded;

const NOW = new Date("2026-11-04T09:00:00Z");
const day = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);

const remindersOf = (userId: string) =>
  db.notification.findMany({
    where: { userId, type: { in: ["DUE_SOON", "TASK_OVERDUE"] } },
    select: { type: true, taskId: true },
  });

const setDue = (taskId: string, ymd: string, extra: Record<string, unknown> = {}) =>
  db.task.update({ where: { id: taskId }, data: { dueDate: day(ymd), ...extra } });

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
  actAs(null); // zamanlanmis is oturumsuz calisir
});

afterAll(async () => {
  await db.$disconnect();
});

describe("vade hatırlatmaları", () => {
  it("yarın bitecek görev için atanan kişiye bir kez 'vadesi yarın' gider", async () => {
    await setDue(world.taskA.id, "2026-11-05");

    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 1, overdue: 0 });
    // Ayni gun tekrar calisma (yeniden baslayan sunucu, sonraki tur) ikinci kez gondermez.
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });

    await expect(remindersOf(world.users.bob.id)).resolves.toEqual([
      { type: "DUE_SOON", taskId: world.taskA.id },
    ]);
  });

  it("vade değişirse yeni tarih için hatırlatma yeniden gider", async () => {
    await setDue(world.taskA.id, "2026-11-05");
    await runDueReminders(NOW);

    // Vade bir gun ertelendi; ertesi gun yine "yarın" hatirlatmasi gitmeli.
    await setDue(world.taskA.id, "2026-11-06");
    const nextDay = new Date("2026-11-05T09:00:00Z");
    await expect(runDueReminders(nextDay)).resolves.toEqual({ dueSoon: 1, overdue: 0 });
    await expect(remindersOf(world.users.bob.id)).resolves.toHaveLength(2);
  });

  it("vadesi geçen açık görev için bir kez 'vadesi geçti' gider", async () => {
    await setDue(world.taskA.id, "2026-11-02");

    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 1 });
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });
    await expect(remindersOf(world.users.bob.id)).resolves.toEqual([
      { type: "TASK_OVERDUE", taskId: world.taskA.id },
    ]);
  });

  it("bugün biten görev henüz gecikmiş sayılmaz", async () => {
    await setDue(world.taskA.id, "2026-11-04");
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });
  });

  it("çok eski gecikmiş görevler toplu e-posta üretmez (7 günlük pencere)", async () => {
    await setDue(world.taskA.id, "2026-10-01");
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });
  });

  it("tamamlanan, iptal edilen veya atanmamış göreve hatırlatma gitmez", async () => {
    await setDue(world.taskA.id, "2026-11-05", { status: "DONE" });
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });

    await setDue(world.taskA.id, "2026-11-05", { status: "CANCELLED" });
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });

    await setDue(world.taskA.id, "2026-11-05", { status: "TODO", assigneeId: null });
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });
  });

  it("arşivlenmiş projedeki göreve ve pasif kullanıcıya hatırlatma gitmez", async () => {
    await setDue(world.archivedTask.id, "2026-11-05", { assigneeId: world.users.alice.id });
    await setDue(world.taskA.id, "2026-11-05", { assigneeId: world.users.inactive.id });

    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });
    await expect(remindersOf(world.users.alice.id)).resolves.toEqual([]);
  });

  it("projenin hatırlatma süresi 3 günse 3 gün kala gider, 4 gün kala gitmez", async () => {
    await db.project.update({ where: { id: world.projectA.id }, data: { dueReminderDays: 3 } });

    await setDue(world.taskA.id, "2026-11-08"); // 4 gun
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });

    await setDue(world.taskA.id, "2026-11-07"); // 3 gun
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 1, overdue: 0 });
    // Vade yaklastikca ayni vade icin yeniden gonderilmez.
    const later = new Date("2026-11-06T09:00:00Z");
    await expect(runDueReminders(later)).resolves.toEqual({ dueSoon: 0, overdue: 0 });

    const [notification] = await db.notification.findMany({
      where: { userId: world.users.bob.id, type: "DUE_SOON" },
      select: { title: true },
    });
    expect(notification.title).toContain("3 gün kaldı");
  });

  it("hatırlatma süresi 0 ise vadeden önce gönderilmez, gecikme uyarısı yine gider", async () => {
    await db.project.update({ where: { id: world.projectA.id }, data: { dueReminderDays: 0 } });

    await setDue(world.taskA.id, "2026-11-05");
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 0 });

    await setDue(world.taskA.id, "2026-11-03");
    await expect(runDueReminders(NOW)).resolves.toEqual({ dueSoon: 0, overdue: 1 });
  });
});
