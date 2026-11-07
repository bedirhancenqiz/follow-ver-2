import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it } from "vitest";

// Gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import { createTaskAction, updateTaskAction } from "@/server/actions/tasks";
import { createTaskFromMessageAction, sendMessageAction } from "@/server/actions/chat";

/**
 * Gorev aciklamasi ve sohbet mesajindaki @mention: etiketlenen uyeye bildirim, "Atanan"
 * bossa ilk etiketlenen uyeye atama. Yabanci (projeye uye olmayan) kisi ne atanir ne
 * bildirim alir. Proje A: sahip alice, uye bob; charlie YABANCI.
 */

let world: Seeded;

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) fd.set(key, value);
  return fd;
};

const mention = (user: { id: string; name: string }) => `@[${user.name}](${user.id})`;

const notificationsOf = (userId: string) =>
  db.notification.findMany({ where: { userId }, select: { type: true, title: true } });

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
  actAs(world.users.alice.id);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("görev açıklamasında @mention", () => {
  it("Atanan boşsa ilk etiketlenen üyeye atanır; ona atama bildirimi gider, mention değil", async () => {
    const { bob } = world.users;
    const state = await createTaskAction(
      {},
      form({
        projectId: world.projectA.id,
        title: "Raporu hazırla",
        description: `${mention(bob)} cumaya kadar lütfen`,
        assigneeId: "",
      }),
    );
    expect(state.ok).toBe(true);

    const task = await db.task.findFirst({ where: { title: "Raporu hazırla" } });
    expect(task?.assigneeId).toBe(bob.id);
    await expect(notificationsOf(bob.id)).resolves.toEqual([
      expect.objectContaining({ type: "TASK_ASSIGNED" }),
    ]);
  });

  it("Atanan açıkça seçildiyse o geçerli; etiketlenen diğer üye mention bildirimi alır", async () => {
    const { alice, bob } = world.users;
    await createTaskAction(
      {},
      form({
        projectId: world.projectA.id,
        title: "Kendi işim",
        description: `${mention(bob)} haberin olsun`,
        assigneeId: alice.id,
      }),
    );

    const task = await db.task.findFirst({ where: { title: "Kendi işim" } });
    expect(task?.assigneeId).toBe(alice.id);
    await expect(notificationsOf(bob.id)).resolves.toEqual([
      expect.objectContaining({ type: "MENTIONED" }),
    ]);
  });

  it("YABANCI etiketlenirse atanmaz ve bildirim almaz", async () => {
    const { charlie } = world.users;
    const state = await createTaskAction(
      {},
      form({
        projectId: world.projectA.id,
        title: "Yabancıya atama denemesi",
        description: `${mention(charlie)} bunu yap`,
        assigneeId: "",
      }),
    );
    expect(state.ok).toBe(true);

    const task = await db.task.findFirst({ where: { title: "Yabancıya atama denemesi" } });
    expect(task?.assigneeId).toBeNull();
    await expect(notificationsOf(charlie.id)).resolves.toEqual([]);
  });

  it("düzenlemede yalnızca yeni eklenen kişi bildirim alır", async () => {
    const { alice, bob } = world.users;
    const base = {
      projectId: world.projectA.id,
      taskId: world.taskA.id,
      title: world.taskA.title,
      assigneeId: bob.id,
      status: "TODO",
      priority: "MEDIUM",
    };

    // Ilk duzenleme: alice etiketlenir (alice kendisi duzenledigi icin bildirim almaz).
    actAs(bob.id);
    await updateTaskAction({}, form({ ...base, description: `${mention(alice)} bakar mısın` }));
    await expect(notificationsOf(alice.id)).resolves.toHaveLength(1);

    // Ayni mention korunup metin degisirse yeni bildirim yazilmaz.
    await updateTaskAction(
      {},
      form({ ...base, description: `${mention(alice)} bakar mısın, acil` }),
    );
    await expect(notificationsOf(alice.id)).resolves.toHaveLength(1);
  });
});

describe("sohbetten @isim ile görev atama", () => {
  it("mesajda etiketlenen üye görevi alır; başlıkta baştaki mention yer almaz", async () => {
    const { bob } = world.users;
    await sendMessageAction(
      {},
      form({ projectId: world.projectA.id, body: `${mention(bob)} raporu hazırla` }),
    );
    const message = await db.channelMessage.findFirstOrThrow({
      where: { channel: { projectId: world.projectA.id } },
    });

    const result = await createTaskFromMessageAction(message.id);
    expect(result.ok).toBe(true);

    const task = await db.task.findUniqueOrThrow({
      where: { id: result.ok ? result.taskId : "" },
    });
    expect(task.assigneeId).toBe(bob.id);
    expect(task.title).toBe("raporu hazırla");
    await expect(notificationsOf(bob.id)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "MENTIONED" }),
        expect.objectContaining({ type: "TASK_ASSIGNED" }),
      ]),
    );
  });
});
