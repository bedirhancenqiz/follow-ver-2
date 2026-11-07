import { z } from "zod";

export const sendMessageSchema = z.object({
  projectId: z.string().min(1),
  body: z
    .string()
    .max(5000, "Mesaj en fazla 5000 karakter olabilir.")
    .transform((v) => v.trim()),
});
