"use server";

import { compare, hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dal";
import { AVATAR_MAX_BYTES, avatarExtension, deleteAvatar, saveAvatar } from "@/lib/uploads";
import { SIGNATURE_HEAD_BYTES, matchesExtension } from "@/server/file-signature";
import { changePasswordSchema, profileSchema } from "@/lib/validation/users";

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

  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!row || !(await compare(currentPassword, row.passwordHash))) {
    return { error: "Mevcut şifreniz hatalı." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hash(newPassword, 12) },
  });
  return { ok: true, message: "Şifreniz güncellendi." };
}
