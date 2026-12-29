import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it, vi } from "vitest";

// invitation.ts yalnizca AuthError sinifi icin next-auth'u import eder; paket vitest altinda
// "next/server" cozemedigi icin yuklenemez. signIn zaten app-env'de sahtedir.
vi.mock("next-auth", () => ({ AuthError: class AuthError extends Error {} }));

// Gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import { createTeamAction, setTeamMembersAction } from "@/server/actions/teams";
import { createUserAction, inviteUserAction, setUserTeamsAction } from "@/server/actions/users";
import { acceptInvitationAction } from "@/server/actions/invitation";
import { createTaskAction } from "@/server/actions/tasks";

/**
 * Birimler (docs/YETKI-MATRISI.md bolum 8): yalnizca ADMIN yonetir; birim uyeligi Kullanicilar
 * ve Birimler ekranlarindan belirlenir; birime atama bildirimi.
 */

let world: Seeded;

const form = (entries: Record<string, string | string[]>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    if (Array.isArray(value)) value.forEach((item) => fd.append(key, item));
    else fd.set(key, value);
  }
  return fd;
};

const teamsOf = async (userId: string) =>
  (await db.teamMember.findMany({ where: { userId }, select: { teamId: true } }))
    .map((row) => row.teamId)
    .sort();

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("birim yönetimi", () => {
  it("MEMBER birim oluşturamaz (ana sayfaya yönlendirilir)", async () => {
    actAs(world.users.alice.id);
    await expect(
      createTeamAction({}, form({ name: "Yazılım", color: "#1e40af", description: "" })),
    ).rejects.toMatchObject({ to: "/" });
    expect(await db.team.count()).toBe(0);
  });

  it("ADMIN birim oluşturur", async () => {
    actAs(world.users.admin.id);
    const created = await createTeamAction(
      {},
      form({ name: "Yazılım", color: "#1e40af", description: "" }),
    );
    expect(created.ok).toBe(true);
    expect(await db.team.count({ where: { name: "Yazılım" } })).toBe(1);
  });
});

describe("kullanıcıyı birime atama", () => {
  it("MEMBER başkasının birimlerini değiştiremez", async () => {
    const team = await db.team.create({ data: { name: "Destek" } });
    actAs(world.users.alice.id);
    await expect(
      setUserTeamsAction({}, form({ userId: world.users.bob.id, teamIds: [team.id] })),
    ).rejects.toMatchObject({ to: "/" });
    expect(await teamsOf(world.users.bob.id)).toEqual([]);
  });

  it("ADMIN birimleri verilen listeyle eşitler; var olmayan birim yok sayılır", async () => {
    const [a, b] = await Promise.all([
      db.team.create({ data: { name: "Destek" } }),
      db.team.create({ data: { name: "Satış" } }),
    ]);
    actAs(world.users.admin.id);
    const first = await setUserTeamsAction(
      {},
      form({ userId: world.users.bob.id, teamIds: [a.id, "yok"] }),
    );
    expect(first.ok).toBe(true);
    expect(await teamsOf(world.users.bob.id)).toEqual([a.id]);

    await setUserTeamsAction({}, form({ userId: world.users.bob.id, teamIds: [b.id] }));
    expect(await teamsOf(world.users.bob.id)).toEqual([b.id]);

    await setUserTeamsAction({}, form({ userId: world.users.bob.id }));
    expect(await teamsOf(world.users.bob.id)).toEqual([]);
  });

  it("MEMBER birimin üyelerini değiştiremez", async () => {
    const team = await db.team.create({ data: { name: "Destek" } });
    actAs(world.users.alice.id);
    await expect(
      setTeamMembersAction({}, form({ teamId: team.id, userIds: [world.users.bob.id] })),
    ).rejects.toMatchObject({ to: "/" });
    expect(await db.teamMember.count({ where: { teamId: team.id } })).toBe(0);
  });

  it("ADMIN birimin üyelerini eşitler; kullanıcının diğer birimleri durur", async () => {
    const [support, sales] = await Promise.all([
      db.team.create({ data: { name: "Destek" } }),
      db.team.create({ data: { name: "Satış" } }),
    ]);
    await db.teamMember.create({ data: { teamId: sales.id, userId: world.users.bob.id } });
    actAs(world.users.admin.id);

    const first = await setTeamMembersAction(
      {},
      form({ teamId: support.id, userIds: [world.users.bob.id, world.users.alice.id, "yok"] }),
    );
    expect(first.ok).toBe(true);
    expect(
      (await db.teamMember.findMany({ where: { teamId: support.id }, select: { userId: true } }))
        .map((row) => row.userId)
        .sort(),
    ).toEqual([world.users.alice.id, world.users.bob.id].sort());
    expect(await teamsOf(world.users.bob.id)).toEqual([sales.id, support.id].sort());

    await setTeamMembersAction({}, form({ teamId: support.id, userIds: [world.users.alice.id] }));
    expect(await teamsOf(world.users.bob.id)).toEqual([sales.id]);
    expect(await teamsOf(world.users.alice.id)).toEqual([support.id]);
  });

  it("ADMIN süper yöneticinin birim üyeliğini değiştiremez", async () => {
    const team = await db.team.create({ data: { name: "Destek" } });
    const superAdmin = await db.user.create({
      data: {
        name: "Süper",
        email: "super@test.local",
        passwordHash: "x",
        role: "SUPER_ADMIN",
        totpEnabled: true,
      },
    });
    await db.teamMember.create({ data: { teamId: team.id, userId: superAdmin.id } });
    actAs(world.users.admin.id);

    const state = await setTeamMembersAction(
      {},
      form({ teamId: team.id, userIds: [world.users.bob.id] }),
    );
    expect(state.ok).toBe(true);
    expect(await teamsOf(superAdmin.id)).toEqual([team.id]);
    expect(await teamsOf(world.users.bob.id)).toEqual([team.id]);
  });

  it("doğrudan oluşturulan kullanıcı seçilen birimlere eklenir", async () => {
    const team = await db.team.create({ data: { name: "Destek" } });
    actAs(world.users.admin.id);
    const state = await createUserAction(
      {},
      form({
        name: "Yeni Kişi",
        email: "yeni@test.local",
        role: "MEMBER",
        password: "Parola-123456",
        teamIds: [team.id],
      }),
    );
    expect(state.ok).toBe(true);
    const user = await db.user.findUniqueOrThrow({ where: { email: "yeni@test.local" } });
    expect(await teamsOf(user.id)).toEqual([team.id]);
  });

  it("davetli kayıt olunca davetteki birimlere eklenir; silinen birim atlanır", async () => {
    const [kept, removed] = await Promise.all([
      db.team.create({ data: { name: "Destek" } }),
      db.team.create({ data: { name: "Satış" } }),
    ]);
    actAs(world.users.admin.id);
    const invited = await inviteUserAction(
      {},
      form({ email: "davetli@test.local", role: "MEMBER", teamIds: [kept.id, removed.id] }),
    );
    expect(invited.ok).toBe(true);
    const invitation = await db.invitation.findFirstOrThrow({
      where: { email: "davetli@test.local" },
    });
    expect([...invitation.teamIds].sort()).toEqual([kept.id, removed.id].sort());

    await db.team.delete({ where: { id: removed.id } });
    await acceptInvitationAction(
      {},
      form({ token: invitation.token, name: "Davetli Kişi", password: "Parola-123456" }),
    );
    const user = await db.user.findUniqueOrThrow({ where: { email: "davetli@test.local" } });
    expect(await teamsOf(user.id)).toEqual([kept.id]);
  });
});

describe("birime görev atama", () => {
  it("birimin projeye üye olan kişileri bildirim alır, yabancı üye almaz", async () => {
    const team = await db.team.create({
      data: {
        name: "Destek",
        members: {
          create: [{ userId: world.users.bob.id }, { userId: world.users.charlie.id }],
        },
      },
    });
    actAs(world.users.alice.id);
    const state = await createTaskAction(
      {},
      form({
        projectId: world.projectA.id,
        title: "Birime giden iş",
        description: "",
        assigneeId: "",
        teamId: team.id,
        status: "TODO",
        priority: "MEDIUM",
        startDate: "",
        dueDate: "",
      }),
    );
    expect(state.ok).toBe(true);
    const task = await db.task.findFirstOrThrow({ where: { title: "Birime giden iş" } });
    expect(task.teamId).toBe(team.id);
    expect(task.assigneeId).toBeNull();
    // bob proje A'nin uyesi: bildirim alir; charlie yabanci: almaz.
    expect(await db.notification.count({ where: { userId: world.users.bob.id } })).toBe(1);
    expect(await db.notification.count({ where: { userId: world.users.charlie.id } })).toBe(0);
  });

  it("var olmayan birim reddedilir", async () => {
    actAs(world.users.alice.id);
    const state = await createTaskAction(
      {},
      form({
        projectId: world.projectA.id,
        title: "Hayalet birim",
        description: "",
        assigneeId: "",
        teamId: "yok",
        status: "TODO",
        priority: "MEDIUM",
        startDate: "",
        dueDate: "",
      }),
    );
    expect(state.error).toMatch(/birim/);
  });
});
