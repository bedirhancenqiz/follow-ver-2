import type { ProjectRole, Role, TaskPriority, TaskStatus } from "@/generated/prisma/client";

type Tone = "zinc" | "green" | "red" | "amber" | "blue";

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "Yapılacak",
  IN_PROGRESS: "Devam ediyor",
  IN_REVIEW: "İncelemede",
  DONE: "Tamamlandı",
  CANCELLED: "İptal",
};

export const STATUS_TONES: Record<TaskStatus, Tone> = {
  TODO: "zinc",
  IN_PROGRESS: "blue",
  IN_REVIEW: "amber",
  DONE: "green",
  CANCELLED: "red",
};

/** Kanbanda sutun olmayan CANCELLED disinda kalan, kullanicinin secebildigi durumlar. */
export const STATUS_ORDER: TaskStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"];

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: "Düşük",
  MEDIUM: "Orta",
  HIGH: "Yüksek",
  URGENT: "Acil",
};

export const PRIORITY_TONES: Record<TaskPriority, Tone> = {
  LOW: "zinc",
  MEDIUM: "blue",
  HIGH: "amber",
  URGENT: "red",
};

export const PRIORITY_ORDER: TaskPriority[] = ["URGENT", "HIGH", "MEDIUM", "LOW"];

export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  OWNER: "Sahip",
  MEMBER: "Üye",
};

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Süper yönetici",
  ADMIN: "Yönetici",
  MEMBER: "Üye",
};
