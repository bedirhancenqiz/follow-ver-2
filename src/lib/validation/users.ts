import { z } from "zod";

export const emailSchema = z
  .email("Geçerli bir e-posta adresi girin.")
  .transform((v) => v.trim().toLowerCase());

export const passwordSchema = z
  .string()
  .min(12, "Şifre en az 12 karakter olmalı.")
  .max(128, "Şifre en fazla 128 karakter olabilir.")
  .regex(/[a-z]/, "Şifre en az bir küçük harf içermeli.")
  .regex(/[A-Z]/, "Şifre en az bir büyük harf içermeli.")
  .regex(/[0-9]/, "Şifre en az bir rakam içermeli.");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Ad en az 2 karakter olmalı.")
  .max(80, "Ad en fazla 80 karakter olabilir.");

export const roleSchema = z.enum(["SUPER_ADMIN", "ADMIN", "MEMBER"]);

/** Formdaki birim onay kutulari (name="teamIds"); var olmayan id'ler sunucuda ayiklanir. */
export const teamIdsSchema = z.array(z.string().min(1)).max(100);

export const inviteUserSchema = z.object({
  email: emailSchema,
  role: roleSchema,
  teamIds: teamIdsSchema,
});

export const createUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  role: roleSchema,
  password: passwordSchema,
  sendMail: z.boolean(),
  teamIds: teamIdsSchema,
});

export const userTeamsSchema = z.object({
  userId: z.string().min(1),
  teamIds: teamIdsSchema,
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(10),
  name: nameSchema,
  password: passwordSchema,
});

export const resetPasswordSchema = z.object({
  userId: z.string().min(1),
  password: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetWithTokenSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

export const profileSchema = z.object({
  name: nameSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Mevcut şifrenizi girin."),
  newPassword: passwordSchema,
});
