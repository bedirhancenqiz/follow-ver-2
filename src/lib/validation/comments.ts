import { z } from "zod";

export const commentBodySchema = z
  .string()
  .max(5000, "Yorum en fazla 5000 karakter olabilir.")
  .transform((v) => v.trim());

export const createCommentSchema = z.object({
  taskId: z.string().min(1),
  body: commentBodySchema,
});

export const updateCommentSchema = z.object({
  commentId: z.string().min(1),
  body: commentBodySchema,
});

export const taskAttachmentSchema = z.object({
  taskId: z.string().min(1),
});
