"use server";

import { compare, hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { unstable_update } from "@/lib/auth";
import { requireUser } from "@/lib/dal";
import { AVATAR_MAX_BYTES, avatarExtension, deleteAvatar, saveAvatar } from "@/lib/uploads";
import { SIGNATURE_HEAD_BYTES, matchesExtension } from "@/server/file-signature";
import { changePasswordSchema, profileSchema } from "@/lib/validation/users";
import { passwordPolicyError } from "@/lib/password-policy";
import {
  PASSWORD_CHANGE_RULE,
  checkRateLimit,
  logRateLimited,
  resetRateLimit,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";
import { disconnectUser } from "@/server/realtime";
import { avatarQuotaError } from "@/server/upload-quota";

export type ProfileState = { ok?: boolean; message?: string; error?: string };

const PROFILE_PATH = "/profile";

export async function updateProfileAction(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Geçersiz bilgiler." };
  }

  const file = formData.get("avatar");
  let storedName: string | null = null;
  if (file instanceof File && file.size > 0) {
    // file.type tarayicidan gelir, tek basina guvenilmez: icerigin ilk baytlari da kontrol edilir.
    const ext = avatarExtension(file.type);
    if (!ext) return { error: "Avatar PNG, JPEG, WEBP veya GIF olmalı." };
    if (file.size > AVATAR_MAX_BYTES) return { error: "Avatar en fazla 2 MB olabilir." };
    const quota = await avatarQuotaError(file.size);
    if (quota) return { error: quota };
    const head = new Uint8Array(await file.slice(0, SIGNATURE_HEAD_BYTES).arrayBuffer());
    if (!matchesExtension(head, ext)) {
      return { error: "Avatar içeriği bir resim dosyası değil." };
    }
    storedName = await saveAvatar(file, ext);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name, ...(storedName ? { avatarPath: storedName } : {}) },
  });
  if (storedName) await deleteAvatar(user.avatarPath);

  revalidatePath(PROFILE_PATH);
  return { ok: true, message: "Profiliniz güncellendi." };
}

export async function removeAvatarAction(): Promise<void> {
  const user = await requireUser();
  if (!user.avatarPath) return;
  await prisma.user.update({ where: { id: user.id }, data: { avatarPath: null } });
  await deleteAvatar(user.avatarPath);
  revalidatePath(PROFILE_PATH);
}

export async function changePasswordAction(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Geçersiz bilgiler." };
  }
  const { currentPassword, newPassword } = parsed.data;
  if (currentPassword === newPassword) {
    return { error: "Yeni şifre mevcut şifreden farklı olmalı." };
  }
  const policy = passwordPolicyError(newPassword, { name: user.name, email: user.email });
  if (policy) return { error: policy };

  // Acik birakilmis (veya calinmis) bir oturumdan mevcut sifre sinirsiz denenemesin.
  const limitKey = `password-change:${user.id}`;
  const limit = checkRateLimit(limitKey, PASSWORD_CHANGE_RULE);
  if (!limit.ok) {
    logRateLimited("password-change", limitKey);
    return { error: tooManyAttemptsMessage(limit.retryAfterSeconds) };
  }

  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!row || !(await compare(currentPassword, row.passwordHash))) {
    return { error: "Mevcut şifreniz hatalı." };
  }

  await prisma.user.update({
    where: { id: user.id },
    // sessionVersion artar: baska cihazlardaki oturumlar duser. Bu oturum JWT yenilenerek kalir.
    data: {
      passwordHash: await hash(newPassword, 12),
      sessionVersion: { increment: 1 },
      mustChangePassword: false,
    },
  });
  resetRateLimit(limitKey);
  // Cookie ayni istekte henuz eski JWT'yi tasir; DAL yeni sessionVersion ile
  // eslesmez. Yonlendirme yeni cookie ile taze bir istek acar, kullanici iceride kalir.
  await unstable_update({});
  disconnectUser(user.id);
  revalidatePath(PROFILE_PATH);
  redirect(`${PROFILE_PATH}?ok=password`);
}
