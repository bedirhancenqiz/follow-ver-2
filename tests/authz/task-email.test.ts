import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it, vi } from "vitest";

// Gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import { sendMail } from "@/lib/mail";
import { SMTP_NOT_CONFIGURED } from "@/lib/validation/task-email";
import { emailTaskAction, emailTasksAction } from "@/server/actions/task-email";
import { clearRateLimits } from "@/server/rate-limit";

/**
 * Gorevin e-posta ile gonderilmesi (8B, docs/YETKI-MATRISI.md bolum 3).
 * Proje A: sahip alice, uye bob; charlie YABANCI (proje B'nin sahibi).
 */

let world: Seeded;
const sent = vi.mocked(sendMail);

const form = (entries: Record<string, string | string[]>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    if (Array.isArray(value)) value.forEach((v) => fd.append(key, v));
    else fd.set(key, value);
  }
  return fd;
};

const recipientsOf = () => sent.mock.calls.map(([msg]) => msg.to);

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
  clearRateLimits();
  process.env.SMTP_HOST = "smtp.test.local";
  delete process.env.MAIL_ALLOWED_DOMAINS;
  sent.mockReset();
  sent.mockResolvedValue({ sent: true });
  actAs(world.users.alice.id);
});

afterAll(async () => {
  delete process.env.SMTP_HOST;
  await db.$disconnect();
});

describe("tek görev gönderimi", () => {
  it("üye kendi projesinin görevini üyeye ve serbest adrese gönderir; her alıcıya ayrı e-posta", async () => {
    const state = await emailTaskAction(
      {},
      form({
        taskId: world.taskA.id,
        memberIds: [world.users.bob.id],
        addresses: "dis@sirket.local, BOB@test.local",
        note: "Göz atar mısın?",
      }),
    );
    expect(state.ok).toBe(true);
    // bob'un adresi elle de yazildi: ayni kisiye ikinci e-posta gitmez.
    expect(recipientsOf().sort()).toEqual(["bob@test.local", "dis@sirket.local"]);
    const [msg] = sent.mock.calls[0];
    expect(msg.text).toContain("A projesindeki görev");
    expect(msg.text).toContain("Göz atar mısın?");

    const log = await db.activityLog.findFirst({
      where: { taskId: world.taskA.id, action: "TASK_EMAILED" },
    });
    expect(log).not.toBeNull();
  });

  it("YABANCI projenin görevi gönderilemez ve e-posta gitmez", async () => {
    const state = await emailTaskAction(
      {},
      form({ taskId: world.taskB.id, addresses: "x@sirket.local" }),
    );
    expect(state.error).toBeTruthy();
    expect(sent).not.toHaveBeenCalled();
  });

  it("projeye üye olmayan kişi alıcı olarak seçilemez", async () => {
    const state = await emailTaskAction(
      {},
      form({ taskId: world.taskA.id, memberIds: [world.users.charlie.id] }),
    );
    expect(state.error).toMatch(/aktif üyesi değil/);
    expect(sent).not.toHaveBeenCalled();
  });

  it("MAIL_ALLOWED_DOMAINS dışındaki adres reddedilir", async () => {
    process.env.MAIL_ALLOWED_DOMAINS = "sirket.local";
    const state = await emailTaskAction(
      {},
      form({ taskId: world.taskA.id, addresses: "ali@sirket.local, kotu@gmail.com" }),
    );
    expect(state.error).toMatch(/kotu@gmail\.com/);
    expect(sent).not.toHaveBeenCalled();
  });

  it("SMTP yapılandırılmamışken 'SMTP yapılandırılmamış' döner", async () => {
    delete process.env.SMTP_HOST;
    const state = await emailTaskAction(
      {},
      form({ taskId: world.taskA.id, memberIds: [world.users.bob.id] }),
    );
    expect(state.error).toBe(SMTP_NOT_CONFIGURED);
    expect(sent).not.toHaveBeenCalled();
  });

  it("alıcısız gönderim reddedilir", async () => {
    const state = await emailTaskAction({}, form({ taskId: world.taskA.id }));
    expect(state.error).toMatch(/alıcı/);
  });

  it("arşivli projede üye görevi gönderebilir (okuma işlemi)", async () => {
    const state = await emailTaskAction(
      {},
      form({ taskId: world.archivedTask.id, memberIds: [world.users.bob.id] }),
    );
    expect(state.ok).toBe(true);
  });
});

describe("listeden toplu gönderim", () => {
  it("seçilen görevler tek e-postada gider", async () => {
    const state = await emailTasksAction(
      {},
      form({
        projectId: world.projectA.id,
        taskIds: [world.taskA.id],
        memberIds: [world.users.bob.id],
      }),
    );
    expect(state.ok).toBe(true);
    expect(sent).toHaveBeenCalledTimes(1);
    expect(sent.mock.calls[0][0].html).toContain("<table");
  });

  it("başka projenin görevi araya karıştırılamaz", async () => {
    const state = await emailTasksAction(
      {},
      form({
        projectId: world.projectA.id,
        taskIds: [world.taskA.id, world.taskB.id],
        memberIds: [world.users.bob.id],
      }),
    );
    expect(state.error).toMatch(/bu projede değil/);
    expect(sent).not.toHaveBeenCalled();
  });

  it("YABANCI proje adına gönderilemez", async () => {
    const state = await emailTasksAction(
      {},
      form({
        projectId: world.projectB.id,
        taskIds: [world.taskB.id],
        addresses: "x@sirket.local",
      }),
    );
    expect(state.error).toBeTruthy();
    expect(sent).not.toHaveBeenCalled();
  });
});
