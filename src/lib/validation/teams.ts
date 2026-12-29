import { z } from "zod";

const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Renk #RRGGBB biçiminde olmalı.")
  .transform((v) => v.toLowerCase());

export const teamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Birim adı en az 2 karakter olmalı.")
    .max(40, "Birim adı en fazla 40 karakter olabilir."),
  color: colorSchema,
  description: z
    .string()
    .max(200, "Açıklama en fazla 200 karakter olabilir.")
    .transform((v) => (v.trim() ? v.trim() : null)),
});

export const updateTeamSchema = teamSchema.extend({ teamId: z.string().min(1) });

/** Formdaki uye onay kutulari (name="userIds"); var olmayan id'ler sunucuda ayiklanir. */
export const teamMembersSchema = z.object({
  teamId: z.string().min(1),
  userIds: z.array(z.string().min(1)).max(500),
});
