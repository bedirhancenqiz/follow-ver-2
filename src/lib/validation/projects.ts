import { z } from "zod";

export const projectKeySchema = z
  .string()
  .transform((v) => v.trim().toUpperCase())
  .refine(
    (v) => /^[A-Z][A-Z0-9]{1,9}$/.test(v),
    "Proje kodu 2-10 karakter olmalı, harfle başlamalı (ör. SAT).",
  );

export const projectNameSchema = z
  .string()
  .trim()
  .min(2, "Proje adı en az 2 karakter olmalı.")
  .max(80, "Proje adı en fazla 80 karakter olabilir.");

export const projectDescriptionSchema = z
  .string()
  .max(2000, "Açıklama en fazla 2000 karakter olabilir.")
  .transform((v) => (v.trim() ? v.trim() : null));

export const projectRoleSchema = z.enum(["OWNER", "MEMBER"]);

export const createProjectSchema = z.object({
  key: projectKeySchema,
  name: projectNameSchema,
  description: projectDescriptionSchema,
});

export const updateProjectSchema = z.object({
  projectId: z.string().min(1),
  name: projectNameSchema,
  description: projectDescriptionSchema,
});

export const projectMemberSchema = z.object({
  projectId: z.string().min(1),
  userId: z.string().min(1, "Kullanıcı seçin."),
  role: projectRoleSchema,
});

export const tagSchema = z.object({
  projectId: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(1, "Etiket adı gerekli.")
    .max(30, "Etiket adı en fazla 30 karakter olabilir."),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Renk #rrggbb biçiminde olmalı.")
    .transform((v) => v.toLowerCase()),
});
