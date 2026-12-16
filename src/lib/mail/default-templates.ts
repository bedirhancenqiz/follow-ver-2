import type { MailTemplateKey } from "@/generated/prisma/client";

export const DEFAULT_MAIL_TEMPLATES: Record<
  MailTemplateKey,
  { subjectTemplate: string; introHtml: string }
> = {
  TASK_ASSIGNED: {
    subjectTemplate: "Size görev atandı: {{taskRef}} {{taskTitle}}",
    introHtml:
      "<p>Merhaba {{name}},</p><p><b>{{assignerName}}</b>, <b>{{projectName}}</b> projesinde size bir görev atadı.</p>",
  },
  TASK_CREATED: {
    subjectTemplate: "Yeni görev: {{taskRef}} {{taskTitle}}",
    introHtml:
      "<p>Merhaba {{name}},</p><p><b>{{actorName}}</b>, <b>{{projectName}}</b> projesinde yeni bir görev oluşturdu.</p>",
  },
  TASK_STATUS_CHANGED: {
    subjectTemplate: "{{taskRef}} durumu güncellendi",
    introHtml: "<p>Merhaba {{name}},</p><p><b>{{actorName}}</b> görev durumunu değiştirdi.</p>",
  },
  DUE_REMINDER: {
    subjectTemplate: "{{taskRef}} — vade hatırlatması",
    introHtml: "<p>Merhaba {{name}},</p><p>Atandığınız görev için vade hatırlatması.</p>",
  },
  MENTIONED: {
    subjectTemplate: "Sizi bir görevde etiketlediler",
    introHtml: "<p>Merhaba {{name}},</p><p><b>{{actorName}}</b> sizi etiketledi.</p>",
  },
  INVITATION: {
    subjectTemplate: "Follow'a davet edildiniz",
    introHtml: "<p><b>{{inviterName}}</b> sizi Follow ekip uygulamasına davet etti.</p>",
  },
  PASSWORD_RESET: {
    subjectTemplate: "Follow şifre sıfırlama",
    introHtml:
      "<p>Merhaba {{name}},</p><p>Şifrenizi sıfırlamak için aşağıdaki bağlantıyı kullanın.</p>",
  },
  ACCOUNT_CREATED: {
    subjectTemplate: "Follow hesabınız oluşturuldu",
    introHtml: "<p>Merhaba {{name}},</p><p>Follow hesabınız oluşturuldu.</p>",
  },
  TASK_FORWARD: {
    subjectTemplate: "{{taskRef}} {{taskTitle}}",
    introHtml: "<p><b>{{senderName}}</b> size Follow'dan bir görev iletti.</p>",
  },
  DIGEST: {
    subjectTemplate: "Follow günlük özetiniz",
    introHtml: "<p>Merhaba {{name}},</p><p>Bugünkü bildirim özetiniz:</p>",
  },
};
