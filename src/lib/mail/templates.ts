import { appUrl, type MailMessage } from "./index";
import { mailTokens } from "./tokens";

export function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

const dateTimeFmt = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "short",
});

// Tekrarlanan satir ici stiller — tokens.ts tek kaynaktir (SPEC.md §2-3).
const BTN_STYLE = `display:inline-block;background:${mailTokens.colorAccent};color:${mailTokens.colorBg};padding:10px 16px;border-radius:${mailTokens.radius};text-decoration:none;font-weight:700`;
const CARD_STYLE = `margin:16px 0;padding:12px 16px;background:${mailTokens.colorSurface};border-radius:${mailTokens.radius}`;
const MUTED_STYLE = `font-size:13px;color:${mailTokens.colorTextMuted}`;

export function layout(title: string, bodyHtml: string) {
  return `<!doctype html><html lang="tr"><body style="font-family:${mailTokens.fontFamily};color:${mailTokens.colorText};line-height:1.5;background:${mailTokens.colorBg}">
<div style="max-width:560px;margin:0 auto;padding:24px">
<h2 style="margin:0 0 16px;color:${mailTokens.colorAccent}">${escapeHtml(title)}</h2>
${bodyHtml}
<p style="margin-top:32px;font-size:12px;color:${mailTokens.colorTextMuted};border-top:2px solid ${mailTokens.colorDivider};padding-top:12px">Bu e-posta Follow uygulaması tarafından gönderildi.</p>
</div></body></html>`;
}

export function invitationMail(opts: {
  to: string;
  inviterName: string;
  token: string;
  expiresAt: Date;
}): MailMessage {
  const link = appUrl(`/invite/${opts.token}`);
  const until = dateTimeFmt.format(opts.expiresAt);
  return {
    to: opts.to,
    subject: "Follow'a davet edildiniz",
    text: `${opts.inviterName} sizi Follow ekip uygulamasına davet etti.\n\nHesabınızı oluşturmak için bağlantı: ${link}\n\nBağlantı tek kullanımlıktır ve ${until} tarihine kadar (72 saat) geçerlidir.`,
    html: layout(
      "Follow'a davet edildiniz",
      `<p>${escapeHtml(opts.inviterName)} sizi Follow ekip uygulamasına davet etti.</p>
<p><a href="${link}" style="${BTN_STYLE}">Hesabımı oluştur</a></p>
<p style="${MUTED_STYLE}">Bağlantı: ${link}<br>Tek kullanımlıktır, son geçerlilik: ${until}</p>`,
    ),
  };
}

export function accountCreatedMail(opts: {
  to: string;
  name: string;
  tempPassword: string;
}): MailMessage {
  const link = appUrl("/login");
  return {
    to: opts.to,
    subject: "Follow hesabınız oluşturuldu",
    text: `Merhaba ${opts.name},\n\nFollow hesabınız oluşturuldu.\nGiriş: ${link}\nE-posta: ${opts.to}\nGeçici şifre: ${opts.tempPassword}\n\nİlk girişten sonra şifrenizi değiştirmenizi öneririz.`,
    html: layout(
      "Follow hesabınız oluşturuldu",
      `<p>Merhaba ${escapeHtml(opts.name)},</p><p>Follow hesabınız oluşturuldu.</p>
<p>E-posta: <b>${escapeHtml(opts.to)}</b><br>Geçici şifre: <b>${escapeHtml(opts.tempPassword)}</b></p>
<p><a href="${link}">Giriş yap</a></p><p style="${MUTED_STYLE}">İlk girişten sonra şifrenizi değiştirmenizi öneririz.</p>`,
    ),
  };
}

export function passwordResetMail(opts: {
  to: string;
  name: string;
  tempPassword: string;
}): MailMessage {
  return {
    to: opts.to,
    subject: "Follow şifreniz sıfırlandı",
    text: `Merhaba ${opts.name},\n\nŞifreniz yönetici tarafından sıfırlandı.\nYeni geçici şifre: ${opts.tempPassword}\nGiriş: ${appUrl("/login")}`,
    html: layout(
      "Şifreniz sıfırlandı",
      `<p>Merhaba ${escapeHtml(opts.name)},</p><p>Şifreniz yönetici tarafından sıfırlandı.</p>
<p>Yeni geçici şifre: <b>${escapeHtml(opts.tempPassword)}</b></p><p><a href="${appUrl("/login")}">Giriş yap</a></p>`,
    ),
  };
}

export function passwordResetLinkMail(opts: {
  to: string;
  name: string;
  token: string;
  expiresAt: Date;
}): MailMessage {
  const link = appUrl(`/reset/${opts.token}`);
  const until = dateTimeFmt.format(opts.expiresAt);
  return {
    to: opts.to,
    subject: "Follow şifre sıfırlama",
    text: `Merhaba ${opts.name},\n\nŞifrenizi sıfırlamak için bağlantı: ${link}\n\nBağlantı tek kullanımlıktır ve ${until} tarihine kadar geçerlidir.\nBu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz; şifreniz değişmez.`,
    html: layout(
      "Şifre sıfırlama",
      `<p>Merhaba ${escapeHtml(opts.name)},</p>
<p><a href="${link}" style="${BTN_STYLE}">Yeni şifre belirle</a></p>
<p style="${MUTED_STYLE}">Bağlantı: ${link}<br>Tek kullanımlıktır, son geçerlilik: ${until}</p>
<p style="${MUTED_STYLE}">Bu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz; şifreniz değişmez.</p>`,
    ),
  };
}

export function taskAssignedMail(opts: {
  to: string;
  name: string;
  assignerName: string;
  projectName: string;
  taskRef: string;
  title: string;
  path: string;
  dueDate: Date | null;
  priorityLabel: string;
}): MailMessage {
  const link = appUrl(opts.path);
  const due = opts.dueDate
    ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" }).format(
        opts.dueDate,
      )
    : "yok";
  return {
    to: opts.to,
    subject: `Size görev atandı: ${opts.taskRef} ${opts.title}`,
    text: `Merhaba ${opts.name},\n\n${opts.assignerName}, "${opts.projectName}" projesinde size bir görev atadı.\n\n${opts.taskRef} — ${opts.title}\nÖncelik: ${opts.priorityLabel}\nBitiş tarihi: ${due}\n\nGörev: ${link}`,
    html: layout(
      "Size görev atandı",
      `<p>Merhaba ${escapeHtml(opts.name)},</p>
<p>${escapeHtml(opts.assignerName)}, <b>${escapeHtml(opts.projectName)}</b> projesinde size bir görev atadı.</p>
<p style="${CARD_STYLE}">
<b>${escapeHtml(opts.taskRef)}</b> — ${escapeHtml(opts.title)}<br>
<span style="${MUTED_STYLE}">Öncelik: ${escapeHtml(opts.priorityLabel)} · Bitiş tarihi: ${escapeHtml(due)}</span></p>
<p><a href="${link}" style="${BTN_STYLE}">Görevi aç</a></p>`,
    ),
  };
}

export type DueReminderKind = "dueSoon" | "overdue";

/** Vade hatirlatmasi: yarin bitecek gorev veya vadesi gecmis gorev (atanan kisiye). */
export function taskDueReminderMail(opts: {
  kind: DueReminderKind;
  to: string;
  name: string;
  projectName: string;
  taskRef: string;
  title: string;
  path: string;
  dueDate: Date;
  priorityLabel: string;
}): MailMessage {
  const link = appUrl(opts.path);
  // Vade gun hassasiyetinde, UTC gece yarisinda saklanir.
  const due = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" }).format(
    opts.dueDate,
  );
  const heading = opts.kind === "dueSoon" ? "Görevin vadesi yarın" : "Görevin vadesi geçti";
  const lead =
    opts.kind === "dueSoon"
      ? `Size atanan görevin bitiş tarihi yarın (${due}).`
      : `Size atanan görevin bitiş tarihi geçti (${due}) ve görev hâlâ açık.`;
  return {
    to: opts.to,
    subject: `${heading}: ${opts.taskRef} ${opts.title}`,
    text: `Merhaba ${opts.name},\n\n${lead}\n\n${opts.taskRef} — ${opts.title}\nProje: ${opts.projectName}\nÖncelik: ${opts.priorityLabel}\n\nGörev: ${link}`,
    html: layout(
      heading,
      `<p>Merhaba ${escapeHtml(opts.name)},</p>
<p>${escapeHtml(lead)}</p>
<p style="margin:16px 0;padding:12px 16px;background:${opts.kind === "overdue" ? mailTokens.colorAccent100 : mailTokens.colorSurface};border-radius:${mailTokens.radius}">
<b>${escapeHtml(opts.taskRef)}</b> — ${escapeHtml(opts.title)}<br>
<span style="${MUTED_STYLE}">Proje: ${escapeHtml(opts.projectName)} · Öncelik: ${escapeHtml(opts.priorityLabel)} · Bitiş tarihi: ${escapeHtml(due)}</span></p>
<p><a href="${link}" style="${BTN_STYLE}">Görevi aç</a></p>`,
    ),
  };
}

/** Yorum/sohbet/görev açıklamasında birisi etiketlendiğinde. */
export function mentionedMail(opts: {
  to: string;
  name: string;
  actorName: string;
  excerpt: string;
  path: string;
}): MailMessage {
  const link = appUrl(opts.path);
  return {
    to: opts.to,
    subject: `${opts.actorName} sizi etiketledi`,
    text: `Merhaba ${opts.name},\n\n${opts.actorName} sizi bir not içinde etiketledi:\n\n"${opts.excerpt}"\n\nAç: ${link}`,
    html: layout(
      "Sizi etiketlediler",
      `<p>Merhaba ${escapeHtml(opts.name)},</p>
<p>${escapeHtml(opts.actorName)} sizi bir not içinde etiketledi:</p>
<p style="${CARD_STYLE};font-style:italic">${escapeHtml(opts.excerpt)}</p>
<p><a href="${link}" style="${BTN_STYLE}">Aç</a></p>`,
    ),
  };
}

/** Kullanicinin ustunde oldugu gorevin durumu baskasi tarafindan degistiginde. */
export function taskStatusChangedMail(opts: {
  to: string;
  name: string;
  actorName: string;
  taskRef: string;
  title: string;
  statusLabel: string;
  path: string;
}): MailMessage {
  const link = appUrl(opts.path);
  return {
    to: opts.to,
    subject: `${opts.taskRef} durumu değişti: ${opts.statusLabel}`,
    text: `Merhaba ${opts.name},\n\n${opts.actorName}, ${opts.taskRef} — ${opts.title} görevinin durumunu "${opts.statusLabel}" olarak değiştirdi.\n\nGörev: ${link}`,
    html: layout(
      "Görev durumu değişti",
      `<p>Merhaba ${escapeHtml(opts.name)},</p>
<p>${escapeHtml(opts.actorName)}, aşağıdaki görevin durumunu <b>${escapeHtml(opts.statusLabel)}</b> olarak değiştirdi.</p>
<p style="${CARD_STYLE}"><b>${escapeHtml(opts.taskRef)}</b> — ${escapeHtml(opts.title)}</p>
<p><a href="${link}" style="${BTN_STYLE}">Görevi aç</a></p>`,
    ),
  };
}

export type DigestSection = { label: string; items: { title: string; link: string }[] };

/** Gunluk ozet: bos bolumler atlanir, cagiran tarafta items.length===0 ise hic gonderilmez. */
export function digestMail(opts: {
  to: string;
  name: string;
  sections: DigestSection[];
}): MailMessage {
  const sections = opts.sections.filter((section) => section.items.length > 0);
  const text = sections
    .map(
      (section) =>
        `${section.label}:\n${section.items.map((item) => `- ${item.title} (${appUrl(item.link)})`).join("\n")}`,
    )
    .join("\n\n");
  const html = sections
    .map(
      (
        section,
      ) => `<h3 style="margin:20px 0 8px;font-size:14px;color:${mailTokens.colorText}">${escapeHtml(section.label)}</h3>
<ul style="margin:0;padding-left:18px">${section.items
        .map(
          (item) =>
            `<li style="margin-bottom:4px"><a href="${appUrl(item.link)}">${escapeHtml(item.title)}</a></li>`,
        )
        .join("")}</ul>`,
    )
    .join("");
  return {
    to: opts.to,
    subject: "Follow günlük özet",
    text: `Merhaba ${opts.name},\n\nGünlük bildirim özetiniz:\n\n${text}`,
    html: layout(`Merhaba ${escapeHtml(opts.name)}, günlük özetiniz`, html),
  };
}
