import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it } from "vitest";

const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import {
  createTaskFromMessageAction,
  deleteMessageAction,
  sendMessageAction,
} from "@/server/actions/chat";
import { getOrCreateProjectChannel, loadMessagePage } from "@/server/queries/chat";

/**
 * Sohbet mesajı silme (docs/YETKI-MATRISI.md bölüm 6): gönderen veya üye yönetici.
 * Yabancı, diğer üye ve arşivli proje silemez. Silme yumuşaktır.
 */

let world: Seeded;

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) fd.set(key, value);
  return fd;
};

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
  actAs(world.users.bob.id);
});

afterAll(async () => {
  await db.$disconnect();
});

async function sendInA(body: string) {
  actAs(world.users.bob.id);
  const state = await sendMessageAction({}, form({ projectId: world.projectA.id, body }));
  expect(state.ok).toBe(true);
  return db.channelMessage.findFirstOrThrow({
    where: { channel: { projectId: world.projectA.id }, body },
  });
}

describe("sohbet mesajı silme (matris 6)", () => {
  it("gönderen kendi mesajını siler; satır kalır, gövde boşalır, listede görünmez", async () => {
    const message = await sendInA("silinecek mesaj");
    const result = await deleteMessageAction(message.id);
    expect(result.ok).toBe(true);

    const row = await db.channelMessage.findUniqueOrThrow({ where: { id: message.id } });
    expect(row.deletedAt).not.toBeNull();
    expect(row.body).toBe("");

    const channel = await getOrCreateProjectChannel(world.projectA.id, world.projectA.name);
    const page = await loadMessagePage(channel.id);
    expect(page.messages.some((item) => item.id === message.id)).toBe(false);
  });

  it("başka üye silemez", async () => {
    const message = await sendInA("alice silemesin");
    actAs(world.users.alice.id);
    const result = await deleteMessageAction(message.id);
    expect(result.ok).toBe(false);
    const row = await db.channelMessage.findUniqueOrThrow({ where: { id: message.id } });
    expect(row.deletedAt).toBeNull();
    expect(row.body).toBe("alice silemesin");
  });

  it("üyesi olmayan yönetici silemez; üye yönetici silebilir", async () => {
    const message = await sendInA("yonetici");
    actAs(world.users.admin.id);
    const denied = await deleteMessageAction(message.id);
    expect(denied.ok).toBe(false);

    await db.projectMember.create({
      data: { projectId: world.projectA.id, userId: world.users.admin.id, role: "MEMBER" },
    });
    const allowed = await deleteMessageAction(message.id);
    expect(allowed.ok).toBe(true);
    expect(
      (await db.channelMessage.findUniqueOrThrow({ where: { id: message.id } })).deletedAt,
    ).not.toBeNull();
  });

  it("yabancı projenin mesajı silinemez", async () => {
    actAs(world.users.alice.id);
    const result = await deleteMessageAction(world.messageB.id);
    expect(result.ok).toBe(false);
    expect(
      (await db.channelMessage.findUniqueOrThrow({ where: { id: world.messageB.id } })).deletedAt,
    ).toBeNull();
  });

  it("arşivli projede silinemez", async () => {
    const channel = await db.channel.create({
      data: { projectId: world.archived.id, name: "arsiv" },
    });
    const message = await db.channelMessage.create({
      data: { channelId: channel.id, authorId: world.users.alice.id, body: "arsiv mesaji" },
    });
    actAs(world.users.alice.id);
    const result = await deleteMessageAction(message.id);
    expect(result.ok).toBe(false);
    expect(
      (await db.channelMessage.findUniqueOrThrow({ where: { id: message.id } })).deletedAt,
    ).toBeNull();
  });

  it("silinmiş mesajdan görev oluşturulamaz", async () => {
    const message = await sendInA("gorev olmasin");
    expect((await deleteMessageAction(message.id)).ok).toBe(true);
    const result = await createTaskFromMessageAction(message.id);
    expect(result.ok).toBe(false);
  });
});
