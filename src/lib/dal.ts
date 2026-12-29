import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ProjectRole, Role } from "@/generated/prisma/client";
import { isAdminRole, isSuperAdminRole } from "@/lib/roles";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  avatarPath: string | null;
  mustChangePassword: boolean;
  totpEnabled: boolean;
};

type SessionState =
  | { user: CurrentUser; reason?: undefined }
  | { user: null; reason: "anonymous" | "revoked" | "expired" };

/**
 * Data Access Layer: her server tarafli veri erisimi once bu fonksiyonlardan gecmelidir.
 * Oturum cookie'si tek basina yetmez; kullanici her istekte veritabanindan okunur, boylece
 * pasife alinan veya silinen hesabin acik oturumu da aninda gecersiz olur.
 * cache() sayesinde istek basina tek sorgu calisir.
 */
const loadUser = cache(async (): Promise<SessionState> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return { user: null, reason: "anonymous" };

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      avatarPath: true,
      sessionVersion: true,
      mustChangePassword: true,
      totpEnabled: true,
    },
  });
  if (!user || !user.isActive) return { user: null, reason: "revoked" };
  // Sifre degisince sessionVersion artar: eski sifreyle acilmis (belki calinmis) oturumlar
  // 7 gunluk JWT omrunu beklemeden bir sonraki istekte duser.
  if ((session.user.sv ?? 0) !== user.sessionVersion) return { user: null, reason: "expired" };

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatarPath: user.avatarPath,
      mustChangePassword: user.mustChangePassword,
      totpEnabled: user.totpEnabled,
    },
  };
});

async function requireSessionUser(): Promise<CurrentUser> {
  const state = await loadUser();
  if (!state.user) {
    // Gecersiz oturumun cookie'si /logout icinde temizlenir, aksi halde /login'e donup durur.
    if (state.reason === "revoked") redirect("/logout?reason=disabled");
    if (state.reason === "expired") redirect("/logout?reason=expired");
    redirect("/login");
  }
  return state.user;
}

/** Oturum acan kullaniciyi dondurur; yoksa /login'e (pasife alindiysa /logout'a) yonlendirir. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await requireSessionUser();
  if (!user.totpEnabled) redirect("/setup-2fa");
  return user;
}

/** Ilk giriste QR kurulumu: oturum vardir ama TOTP henuz onaylanmamistir. */
export async function requireTotpEnrollment(): Promise<CurrentUser> {
  const user = await requireSessionUser();
  if (user.totpEnabled) redirect(user.mustChangePassword ? "/profile" : "/");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isAdminRole(user.role)) {
    redirect("/");
  }
  return user;
}

export async function requireSuperAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isSuperAdminRole(user.role)) {
    redirect("/");
  }
  return user;
}

/** Yonlendirmeden oturum durumu sorar (ör. dosya servis eden route handler'lar). */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const user = (await loadUser()).user;
  if (!user?.totpEnabled) return null;
  return user;
}

// ---------- Proje erisimi ----------

export type ProjectSummary = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isArchived: boolean;
  /** Vade hatirlatmasi vadeden kac gun once gider (0 = gonderilmez). */
  dueReminderDays: number;
};

export type ProjectAccess = {
  user: CurrentUser;
  project: ProjectSummary;
  role: ProjectRole;
  isOwner: boolean;
};

/** Server action'larda yetkisiz erisimi isaretler; cagiran mesaji kullaniciya dondurur. */
export class AccessError extends Error {}

/**
 * Kullanici projenin uyesi mi? Uye degilse (veya proje yoksa) null.
 * Kullanici yalnizca uyesi oldugu projeleri gorur; bu kontrol her sorguda tekrarlanir.
 */
export const getProjectAccess = cache(async (projectId: string): Promise<ProjectAccess | null> => {
  const user = await requireUser();
  if (!projectId) return null;

  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: user.id } },
    include: {
      project: {
        select: {
          id: true,
          key: true,
          name: true,
          description: true,
          isArchived: true,
          dueReminderDays: true,
        },
      },
    },
  });
  if (!member) return null;

  return { user, project: member.project, role: member.role, isOwner: member.role === "OWNER" };
});

/** Sayfalar icin: uye degilse 404 (projenin varligi sizmaz). */
export async function requireProjectMember(projectId: string): Promise<ProjectAccess> {
  const access = await getProjectAccess(projectId);
  if (!access) notFound();
  return access;
}

/** Server action'lar icin: uye degilse AccessError. */
export async function assertProjectMember(projectId: string): Promise<ProjectAccess> {
  const access = await getProjectAccess(projectId);
  if (!access) throw new AccessError("Bu projeye erişiminiz yok.");
  return access;
}

/** Uyelik + etiket yonetimi gibi islemler yalnizca proje sahibine acik. */
export async function assertProjectOwner(projectId: string): Promise<ProjectAccess> {
  const access = await assertProjectMember(projectId);
  if (!access.isOwner) throw new AccessError("Bu işlem için proje sahibi olmalısınız.");
  return access;
}

/** Arsivlenmis projede icerik degistirilemez. */
export async function assertProjectWritable(projectId: string): Promise<ProjectAccess> {
  const access = await assertProjectMember(projectId);
  if (access.project.isArchived) {
    throw new AccessError("Arşivlenmiş projede değişiklik yapılamaz.");
  }
  return access;
}
