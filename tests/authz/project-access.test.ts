import { actAs, NotFoundError, RedirectError } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it } from "vitest";

// Yetki testleri gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import {
  AccessError,
  assertProjectMember,
  assertProjectOwner,
  assertProjectWritable,
  getCurrentUser,
  getProjectAccess,
  requireAdmin,
  requireProjectMember,
  requireUser,
} from "@/lib/dal";

/**
 * Yetki matrisi bolum 1-2 ve 9: proje erisimi, sahiplik, arsiv, oturum.
 * docs/YETKI-MATRISI.md ile birebir eslesir.
 */

let world: Seeded;

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
  actAs(null);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("oturum (matris 9)", () => {
  it("oturumsuz istek /login'e yönlendirir", async () => {
    actAs(null);
    await expect(requireUser()).rejects.toBeInstanceOf(RedirectError);
    await expect(requireUser()).rejects.toMatchObject({ to: "/login" });
  });

  it("getCurrentUser oturumsuzken null döner (yönlendirmez)", async () => {
    actAs(null);
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("pasife alınan kullanıcının oturumu bir sonraki istekte düşer", async () => {
    actAs(world.users.inactive.id);
    await expect(requireUser()).rejects.toMatchObject({ to: "/logout?reason=disabled" });
  });

  it("oturum açıkken aktif kullanıcı DB'den okunur", async () => {
    actAs(world.users.alice.id);
    await expect(requireUser()).resolves.toMatchObject({
      id: world.users.alice.id,
      email: "alice@test.local",
      role: "MEMBER",
    });
  });

  it("TOTP kurulmamış oturum /setup-2fa'ya yönlendirilir", async () => {
    await db.user.update({
      where: { id: world.users.alice.id },
      data: { totpEnabled: false },
    });
    actAs(world.users.alice.id);
    await expect(requireUser()).rejects.toMatchObject({ to: "/setup-2fa" });
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("oturum açıkken kullanıcı silinirse erişim düşer", async () => {
    // Fixture kullanicilari gorev/proje sahibi oldugu icin silinemez (FK); bagsiz biri kullanilir.
    const temp = await db.user.create({
      data: { name: "Geçici Kişi", email: "gecici@test.local", passwordHash: "x" },
    });
    actAs(temp.id);
    await db.user.delete({ where: { id: temp.id } });
    await expect(requireUser()).rejects.toMatchObject({ to: "/logout?reason=disabled" });
  });
});

describe("yönetici sayfaları (matris 8)", () => {
  it("ADMIN geçer", async () => {
    actAs(world.users.admin.id);
    await expect(requireAdmin()).resolves.toMatchObject({ role: "ADMIN" });
  });

  it("MEMBER ana sayfaya yönlendirilir", async () => {
    actAs(world.users.bob.id);
    await expect(requireAdmin()).rejects.toMatchObject({ to: "/" });
  });
});

describe("proje erişimi (matris 1)", () => {
  it("üye projeyi görür", async () => {
    actAs(world.users.bob.id);
    const access = await getProjectAccess(world.projectA.id);
    expect(access).toMatchObject({ role: "MEMBER", isOwner: false });
    expect(access?.project.key).toBe("AAA");
  });

  it("sahip OWNER olarak görür", async () => {
    actAs(world.users.alice.id);
    await expect(getProjectAccess(world.projectA.id)).resolves.toMatchObject({
      role: "OWNER",
      isOwner: true,
    });
  });

  it("YABANCI için null döner", async () => {
    actAs(world.users.charlie.id);
    await expect(getProjectAccess(world.projectA.id)).resolves.toBeNull();
  });

  it("YABANCI için sayfa 404 verir (projenin varlığı sızmaz)", async () => {
    actAs(world.users.charlie.id);
    await expect(requireProjectMember(world.projectA.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("YABANCI için server action AccessError fırlatır", async () => {
    actAs(world.users.charlie.id);
    await expect(assertProjectMember(world.projectA.id)).rejects.toBeInstanceOf(AccessError);
  });

  it("sistem ADMIN'i üyesi OLMADIĞI projeye erişemez", async () => {
    // Kritik: admin olmak proje üyeliğinin yerine geçmez.
    actAs(world.users.admin.id);
    await expect(getProjectAccess(world.projectA.id)).resolves.toBeNull();
    await expect(requireProjectMember(world.projectA.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("var olmayan proje id'si 404", async () => {
    actAs(world.users.alice.id);
    await expect(requireProjectMember("yok-boyle-bir-id")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("boş proje id'si null döner", async () => {
    actAs(world.users.alice.id);
    await expect(getProjectAccess("")).resolves.toBeNull();
  });
});

describe("proje sahipliği (matris 2)", () => {
  it("OWNER sahiplik gerektiren işlemi yapabilir", async () => {
    actAs(world.users.alice.id);
    await expect(assertProjectOwner(world.projectA.id)).resolves.toMatchObject({ isOwner: true });
  });

  it("MEMBER sahiplik gerektiren işlemi yapamaz", async () => {
    actAs(world.users.bob.id);
    await expect(assertProjectOwner(world.projectA.id)).rejects.toBeInstanceOf(AccessError);
  });

  it("YABANCI sahiplik kontrolünde de AccessError alır", async () => {
    actAs(world.users.charlie.id);
    await expect(assertProjectOwner(world.projectA.id)).rejects.toBeInstanceOf(AccessError);
  });
});

describe("arşivlenmiş proje (matris 1, 3)", () => {
  it("üye arşivli projeyi okuyabilir", async () => {
    actAs(world.users.bob.id);
    await expect(getProjectAccess(world.archived.id)).resolves.toMatchObject({
      project: { isArchived: true },
    });
  });

  it("arşivli projede yazma reddedilir (üye de olsa)", async () => {
    actAs(world.users.bob.id);
    await expect(assertProjectWritable(world.archived.id)).rejects.toBeInstanceOf(AccessError);
  });

  it("arşivli projede sahip de yazamaz", async () => {
    actAs(world.users.alice.id);
    await expect(assertProjectWritable(world.archived.id)).rejects.toBeInstanceOf(AccessError);
  });

  it("arşivsiz projede yazma serbest", async () => {
    actAs(world.users.bob.id);
    await expect(assertProjectWritable(world.projectA.id)).resolves.toMatchObject({
      project: { isArchived: false },
    });
  });
});
