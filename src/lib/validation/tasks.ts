import { z } from "zod";

export const taskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"]);
export const taskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

const titleSchema = z
  .string()
  .trim()
  .min(2, "Başlık en az 2 karakter olmalı.")
  .max(200, "Başlık en fazla 200 karakter olabilir.");

const descriptionSchema = z
  .string()
  .max(10000, "Açıklama en fazla 10000 karakter olabilir.")
  .transform((v) => (v.trim() ? v.trim() : null));

/** Bos string "atanmamis" demektir. */
const optionalIdSchema = z.string().transform((v) => (v.trim() ? v.trim() : null));

const dueDateSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Bitiş tarihi geçersiz.");

// Takvim cubugunun baslangici (SPEC.md §6); bos birakilirsa bitis tarihi kullanilir.
const startDateSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Başlangıç tarihi geçersiz.");

const tagIdsSchema = z.array(z.string().min(1)).max(20, "En fazla 20 etiket seçilebilir.");

export const createTaskSchema = z.object({
  projectId: z.string().min(1),
  title: titleSchema,
  description: descriptionSchema,
  assigneeId: optionalIdSchema,
  /** Birim (bos = birimsiz). Kisi yerine ya da kisiyle birlikte atanabilir. */
  teamId: optionalIdSchema,
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  startDate: startDateSchema,
  dueDate: dueDateSchema,
  tagIds: tagIdsSchema,
});

export const updateTaskSchema = createTaskSchema.extend({
  taskId: z.string().min(1),
});

export const taskStatusChangeSchema = z.object({
  taskId: z.string().min(1),
  status: taskStatusSchema,
});

export const moveTaskSchema = z
  .object({
    taskId: z.string().min(1),
    status: taskStatusSchema,
    orderedIds: z.array(z.string().min(1)).max(500),
  })
  .refine((v) => v.orderedIds.includes(v.taskId), "Sıralama görevi içermiyor.");
