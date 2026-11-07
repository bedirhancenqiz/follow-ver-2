import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it } from "vitest";

// Yetki testleri gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import { AccessError } from "@/lib/dal";
import {
  createTaskAction,
  deleteTaskAction,
  moveTaskAction,
  setTaskStatusAction,
  updateTaskAction,
} from "@/server/actions/tasks";
import { createCommentAction, deleteAttachmentAction } from "@/server/actions/comments";
import { loadOlderMessagesAction, sendMessageAction } from "@/server/actions/chat";
import { loadTask } from "@/server/queries/projects";
import { markNotificationReadAction } from "@/server/actions/notifications";

/**
 * EN KRİTİK KURAL: üyesi olmadığım projenin görevini, dosyasını, mesajını
 * ne görebilirim ne değiştirebilirim. (docs/YETKI-MATRISI.md bölüm 3-6)
 *
 * Bu dosyadaki her test, alice/bob'un ÜYE OLMADIĞI projectB'ye erişmeye çalışır.
 */

let world: Seeded;

const form = (entries: Record<string, string | string[]>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    if (Array.isArray(value)) value.forEach((v) => fd.append(key, v));
    else fd.set(key, value);
  }
  return fd;
};

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
  // Alice, projectB'nin ÜYESİ DEĞİL.
  actAs(world.users.alice.id);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("başka projenin görevi (matris 3)", () => {
  it("okunamaz: loadTask yanlış proje id'siyle null döner", async () => {
    // Doğru taskId ama kendi projesinin id'siyle eşleşmiyor -> null
    await expect(loadTask(world.projectA.id, world.taskB.id)).resolves.toBeNull();
  });

  it("oluşturulamaz: yabancı projede görev açma reddedilir", async () => {
    const state = await createTaskAction(
      {},
      form({
        projectId: world.projectB.id,
        title: "Sızma denemesi",
        description: "",
        assigneeId: "",
        status: "TODO",
        priority: "MEDIUM",
        dueDate: "",
      }),
    );
    expect(state.error).toBeTruthy();
    // Görev gerçekten oluşmamış olmalı.
    await expect(db.task.count({ where: { projectId: world.projectB.id } })).resolves.toBe(1);
  });

  it("düzenlenemez: yabancı projenin görevi güncellenemez", async () => {
    const state = await updateTaskAction(
      {},
      form({
        taskId: world.taskB.id,
        projectId: world.projectB.id,
        title: "Ele geçirildi",
        description: "",
        assigneeId: "",
        status: "DONE",
        priority: "URGENT",
        dueDate: "",
      }),
    );
    expect(state.error).toBeTruthy();
    const task = await db.task.findUnique({ where: { id: world.taskB.id } });
    expect(task?.title).toBe("B projesindeki gizli görev");
    expect(task?.status).toBe("TODO");
  });

  it("durumu değiştirilemez", async () => {
    await expect(setTaskStatusAction(world.taskB.id, "DONE")).rejects.toBeInstanceOf(AccessError);
    const task = await db.task.findUnique({ where: { id: world.taskB.id } });
    expect(task?.status).toBe("TODO");
  });

  it("kanbanda taşınamaz", async () => {
    const result = await moveTaskAction({
      taskId: world.taskB.id,
      status: "DONE",
      orderedIds: [world.taskB.id],
    });
    expect(result.ok).toBe(false);
    const task = await db.task.findUnique({ where: { id: world.taskB.id } });
    expect(task?.status).toBe("TODO");
  });

  it("silinemez", async () => {
    await expect(deleteTaskAction(world.taskB.id)).rejects.toBeInstanceOf(AccessError);
    await expect(db.task.count({ where: { id: world.taskB.id } })).resolves.toBe(1);
  });

  it("kendi projesindeki görevi başka projenin id'siyle taşıyamaz", async () => {
    // taskA (üye olduğu proje) + projectB'nin görev id'si sıralamada -> reddedilmeli
    const result = await moveTaskAction({
      taskId: world.taskA.id,
      status: "DONE",
      orderedIds: [world.taskA.id, world.taskB.id],
    });
    expect(result.ok).toBe(false);
  });
});

describe("başka projenin yorumu ve dosyası (matris 4-5)", () => {
  it("yorum eklenemez", async () => {
    const state = await createCommentAction({}, form({ taskId: world.taskB.id, body: "sızma" }));
    expect(state.error).toBeTruthy();
    await expect(db.comment.count({ where: { taskId: world.taskB.id } })).resolves.toBe(1);
  });

  it("dosya eki silinemez", async () => {
    await expect(deleteAttachmentAction(world.attachmentB.id)).rejects.toBeInstanceOf(AccessError);
    await expect(db.attachment.count({ where: { id: world.attachmentB.id } })).resolves.toBe(1);
  });
});

describe("başka projenin sohbeti (matris 6)", () => {
  it("mesaj gönderilemez", async () => {
    const state = await sendMessageAction(
      {},
      form({ projectId: world.projectB.id, body: "sızma mesajı" }),
    );
    expect(state.error).toBeTruthy();
    await expect(
      db.channelMessage.count({ where: { channelId: world.channelB.id } }),
    ).resolves.toBe(1);
  });

  it("mesajlar okunamaz", async () => {
    const result = await loadOlderMessagesAction(world.projectB.id, null);
    // Yetkisiz erişimde mesaj dönmemeli.
    expect(
      result === null || (Array.isArray(result.messages) && result.messages.length === 0),
    ).toBe(true);
  });
});

describe("başkasının bildirimi (matris 7)", () => {
  it("başkasının bildirimi okundu işaretlenemez", async () => {
    const notification = await db.notification.create({
      data: {
        userId: world.users.charlie.id,
        type: "MENTIONED",
        title: "Charlie'nin bildirimi",
        link: "/",
      },
    });

    actAs(world.users.alice.id);
    await markNotificationReadAction(notification.id);

    const after = await db.notification.findUnique({ where: { id: notification.id } });
    expect(after?.readAt).toBeNull(); // dokunulmamış olmalı
  });
});

describe("kendi projesinde izin verilenler (kontrol grubu)", () => {
  it("üye kendi projesinde görev oluşturabilir", async () => {
    actAs(world.users.bob.id);
    const state = await createTaskAction(
      {},
      form({
        projectId: world.projectA.id,
        title: "Normal görev",
        description: "",
        assigneeId: "",
        status: "TODO",
        priority: "MEDIUM",
        dueDate: "",
      }),
    );
    expect(state.error).toBeUndefined();
    expect(state.ok).toBe(true);
  });

  it("görevi oluşturan silebilir", async () => {
    actAs(world.users.bob.id); // taskA'yı bob açtı
    await expect(deleteTaskAction(world.taskA.id)).rejects.toBeInstanceOf(Error); // redirect
    await expect(db.task.count({ where: { id: world.taskA.id } })).resolves.toBe(0);
  });

  it("görevi oluşturmayan sıradan üye silemez", async () => {
    // alice OWNER olduğu için silebilir; bunun yerine yeni bir üye ile deneriz.
    const dave = await db.user.create({
      data: {
        name: "Dave Ak",
        email: "dave@test.local",
        passwordHash: "x",
        role: "MEMBER",
        projectMembers: { create: { projectId: world.projectA.id, role: "MEMBER" } },
      },
    });
    actAs(dave.id);
    await expect(deleteTaskAction(world.taskA.id)).rejects.toBeInstanceOf(AccessError);
    await expect(db.task.count({ where: { id: world.taskA.id } })).resolves.toBe(1);
  });
});
