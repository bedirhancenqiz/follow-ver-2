import type { ActivityAction } from "@/generated/prisma/client";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/lib/labels";

/**
 * Aktivite kaydinin `meta` alani. Eski/yeni deger burada tutulur; sema degismeden
 * yeni alan eklenebilsin diye Json. Saf modul: istemci bileseni de import edebilir.
 */
export type ActivityMeta = {
  /** Degisen alan, ör. "status" / "priority" / "dueDate" / "title". */
  field?: string;
  from?: string | null;
  to?: string | null;
  /** Gorev/proje/uye adi gibi serbest etiket, ör. eklenen uyenin adi. */
  subject?: string | null;
};

export const ACTIVITY_ACTION_LABELS: Record<ActivityAction, string> = {
  PROJECT_CREATED: "Proje oluşturuldu",
  PROJECT_UPDATED: "Proje güncellendi",
  PROJECT_ARCHIVED: "Proje arşivlendi",
  MEMBER_ADDED: "Üye eklendi",
  MEMBER_REMOVED: "Üye çıkarıldı",
  TASK_CREATED: "Görev oluşturuldu",
  TASK_UPDATED: "Görev güncellendi",
  TASK_ASSIGNED: "Görev atandı",
  TASK_UNASSIGNED: "Atama kaldırıldı",
  TASK_STATUS_CHANGED: "Durum değişti",
  TASK_PRIORITY_CHANGED: "Öncelik değişti",
  TASK_DUE_DATE_CHANGED: "Bitiş tarihi değişti",
  TASK_MOVED: "Görev taşındı",
  TASK_DELETED: "Görev silindi",
  TASK_EMAILED: "Görev e-posta ile gönderildi",
  COMMENT_ADDED: "Yorum eklendi",
  COMMENT_EDITED: "Yorum düzenlendi",
  COMMENT_DELETED: "Yorum silindi",
  ATTACHMENT_ADDED: "Dosya eklendi",
  ATTACHMENT_REMOVED: "Dosya kaldırıldı",
  TAG_ADDED: "Etiket eklendi",
  TAG_REMOVED: "Etiket kaldırıldı",
  USER_CREATED: "Kullanıcı oluşturuldu",
  USER_ROLE_CHANGED: "Kullanıcı rolü değişti",
  USER_ACTIVATED: "Kullanıcı aktifleştirildi",
  USER_DEACTIVATED: "Kullanıcı pasife alındı",
  USER_DELETED: "Kullanıcı silindi",
  USER_PASSWORD_RESET: "Kullanıcı şifresi sıfırlandı",
  USER_TOTP_RESET: "İki aşamalı doğrulama sıfırlandı",
  INVITATION_SENT: "Davet gönderildi",
  MAIL_SETTINGS_UPDATED: "E-posta ayarları güncellendi",
};

/** Filtre kutusunda gosterilen sira. */
export const ACTIVITY_ACTION_ORDER: ActivityAction[] = [
  "TASK_CREATED",
  "TASK_UPDATED",
  "TASK_ASSIGNED",
  "TASK_UNASSIGNED",
  "TASK_STATUS_CHANGED",
  "TASK_PRIORITY_CHANGED",
  "TASK_DUE_DATE_CHANGED",
  "TASK_MOVED",
  "TASK_DELETED",
  "TASK_EMAILED",
  "COMMENT_ADDED",
  "COMMENT_EDITED",
  "COMMENT_DELETED",
  "ATTACHMENT_ADDED",
  "ATTACHMENT_REMOVED",
  "TAG_ADDED",
  "TAG_REMOVED",
  "MEMBER_ADDED",
  "MEMBER_REMOVED",
  "PROJECT_CREATED",
  "PROJECT_UPDATED",
  "PROJECT_ARCHIVED",
  "USER_CREATED",
  "USER_ROLE_CHANGED",
  "USER_ACTIVATED",
  "USER_DEACTIVATED",
  "USER_DELETED",
  "USER_PASSWORD_RESET",
  "USER_TOTP_RESET",
  "INVITATION_SENT",
  "MAIL_SETTINGS_UPDATED",
];

const FIELD_LABELS: Record<string, string> = {
  team: "birim",
  title: "başlık",
  description: "açıklama",
  dueReminderDays: "vade hatırlatması",
  status: "durum",
  priority: "öncelik",
  dueDate: "bitiş tarihi",
  assignee: "atanan kişi",
  name: "ad",
  key: "anahtar",
};

/** Enum degerleri kullaniciya Turkce gosterilir; digerleri oldugu gibi kalir. */
function humanValue(field: string | undefined, value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "yok";
  if (field === "status" && value in STATUS_LABELS) {
    return STATUS_LABELS[value as keyof typeof STATUS_LABELS];
  }
  if (field === "priority" && value in PRIORITY_LABELS) {
    return PRIORITY_LABELS[value as keyof typeof PRIORITY_LABELS];
  }
  return value;
}

/**
 * Kaydin tek satirlik Turkce ozeti: "durum: Yapılacak → Devam ediyor" gibi.
 * Meta yoksa yalnizca eylem etiketi dondurulur.
 */
export function activityDetail(action: ActivityAction, meta: ActivityMeta | null): string | null {
  if (!meta) return null;

  if (meta.field) {
    const label = FIELD_LABELS[meta.field] ?? meta.field;
    // Uzun metin alanlarinda eski/yeni deger gosterilmez, yalnizca alan adi.
    if (meta.from === undefined && meta.to === undefined) return label;
    return `${label}: ${humanValue(meta.field, meta.from)} → ${humanValue(meta.field, meta.to)}`;
  }

  return meta.subject ?? null;
}
