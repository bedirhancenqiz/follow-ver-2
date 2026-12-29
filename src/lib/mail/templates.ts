import { appUrl } from "./index";
import type { MailMessage } from "./types";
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

export function accountCreatedMail(opts: { to: string; name: string }): MailMessage {
  const link = appUrl("/login");
  return {
    to: opts.to,
    subject: "Follow hesabınız oluşturuldu",
    text: `Merhaba ${opts.name},\n\nFollow hesabınız oluşturuldu.\nGiriş: ${link}\nE-posta: ${opts.to}\n\nİlk girişte şifrenizi değiştirmeniz istenecek. Şifrenizi yöneticiniz ayrı bir kanaldan iletir.`,
    html: layout(
      "Follow hesabınız oluşturuldu",
      `<p>Merhaba ${escapeHtml(opts.name)},</p><p>Follow hesabınız oluşturuldu.</p>
<p>E-posta: <b>${escapeHtml(opts.to)}</b></p>
<p><a href="${link}">Giriş yap</a></p><p style="${MUTED_STYLE}">İlk girişte şifrenizi değiştirmeniz istenecek. Şifrenizi yöneticiniz ayrı bir kanaldan iletir.</p>`,
    ),
  };
}

export function passwordResetMail(opts: { to: string; name: string }): MailMessage {
  return {
    to: opts.to,
    subject: "Follow şifreniz sıfırlandı",
    text: `Merhaba ${opts.name},\n\nŞifreniz yönetici tarafından sıfırlandı. Yeni şifreyi yöneticiniz ayrı bir kanaldan iletir.\nGiriş: ${appUrl("/login")}\nİlk girişte şifrenizi değiştirmeniz istenecek.`,
    html: layout(
      "Şifreniz sıfırlandı",
      `<p>Merhaba ${escapeHtml(opts.name)},</p><p>Şifreniz yönetici tarafından sıfırlandı. Yeni şifreyi yöneticiniz ayrı bir kanaldan iletir.</p>
<p><a href="${appUrl("/login")}">Giriş yap</a></p><p style="${MUTED_STYLE}">İlk girişte şifrenizi değiştirmeniz istenecek.</p>`,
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

// ---------- Gorev icerigi (atama + manuel gonderim) ----------

/** E-postaya giden gorev icerigi. Tarihler UTC gece yarisi (gun hassasiyeti). */
export type MailTask = {
  ref: string;
  title: string;
  projectName: string;
  statusLabel: string;
  priorityLabel: string;
  assigneeName: string | null;
  teamName: string | null;
  startDate: Date | null;
  dueDate: Date | null;
  tags: string[];
  /** Mention'lar duz metne cevrilmis aciklama (markdown isaretleri oldugu gibi kalir). */
  description: string | null;
  path: string;
};

const dayFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" });
const day = (d: Date | null) => (d ? dayFmt.format(d) : "—");

const LABEL_STYLE = `padding:4px 12px 4px 0;font-size:13px;color:${mailTokens.colorTextMuted};white-space:nowrap;vertical-align:top`;
const CELL_STYLE = `padding:6px 8px;border-bottom:1px solid ${mailTokens.colorDivider};font-size:13px;vertical-align:top`;
const HEAD_STYLE = `padding:6px 8px;border-bottom:2px solid ${mailTokens.colorDivider};font-size:11px;letter-spacing:0.08em;text-transform:uppercase;text-align:left;color:${mailTokens.colorTextMuted}`;

/** Gorevin tam icerigi: alanlar tablosu + aciklama (HTML, kacirilmis). */
function taskCardHtml(task: MailTask): string {
  const rows: [string, string][] = [
    ["Proje", task.projectName],
    ["Durum", task.statusLabel],
    ["Öncelik", task.priorityLabel],
    ["Atanan", task.assigneeName ?? "Atanmamış"],
    ...(task.teamName ? ([["Birim", task.teamName]] as [string, string][]) : []),
    ["Başlangıç", day(task.startDate)],
    ["Termin", day(task.dueDate)],
  ];
  if (task.tags.length > 0) rows.push(["Etiketler", task.tags.join(", ")]);
  const fields = rows
    .map(
      ([label, value]) =>
        `<tr><td style="${LABEL_STYLE}">${escapeHtml(label)}</td><td style="padding:4px 0;font-size:13px">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const description = task.description
    ? `<div style="margin-top:12px;padding-top:12px;border-top:1px solid ${mailTokens.colorDivider};white-space:pre-wrap;font-size:14px">${escapeHtml(task.description)}</div>`
    : "";
  return `<div style="${CARD_STYLE}">
<div style="font-size:12px;letter-spacing:0.05em;color:${mailTokens.colorAccent700}">${escapeHtml(task.ref)}</div>
<div style="font-size:18px;font-weight:800;margin:2px 0 10px">${escapeHtml(task.title)}</div>
<table role="presentation" style="border-collapse:collapse">${fields}</table>${description}
</div>`;
}

function taskCardText(task: MailTask): string {
  const lines = [
    `${task.ref} — ${task.title}`,
    `Proje: ${task.projectName}`,
    `Durum: ${task.statusLabel}`,
    `Öncelik: ${task.priorityLabel}`,
    `Atanan: ${task.assigneeName ?? "Atanmamış"}`,
    ...(task.teamName ? [`Birim: ${task.teamName}`] : []),
    `Başlangıç: ${day(task.startDate)}`,
    `Termin: ${day(task.dueDate)}`,
  ];
  if (task.tags.length > 0) lines.push(`Etiketler: ${task.tags.join(", ")}`);
  if (task.description) lines.push("", task.description);
  lines.push("", `Görev: ${appUrl(task.path)}`);
  return lines.join("\n");
}

/** Gonderenin istege bagli notu (alintilanmis blok). */
function noteHtml(note: string): string {
  return note
    ? `<blockquote style="margin:16px 0;padding:8px 12px;border-left:2px solid ${mailTokens.colorAccent};white-space:pre-wrap">${escapeHtml(note)}</blockquote>`
    : "";
}

/**
 * Gorev atandiginda: kisiye atamada atanan kisiye, birime atamada (teamName verilir) birimin
 * her uyesine gider. Gorevin tam icerigini tasir (8B).
 */
/** Proje sahibine yeni acilan is bildirimi. */
export function taskCreatedMail(opts: {
  to: string;
  name: string;
  actorName: string;
  task: MailTask;
}): MailMessage {
  const { task } = opts;
  const link = appUrl(task.path);
  return {
    to: opts.to,
    subject: `Yeni görev: ${task.ref} ${task.title}`,
    text: `Merhaba ${opts.name},\n\n${opts.actorName}, "${task.projectName}" projesinde yeni bir görev açtı.\n\n${taskCardText(task)}`,
    html: layout(
      "Yeni görev açıldı",
      `<p>Merhaba ${escapeHtml(opts.name)},</p>
<p>${escapeHtml(opts.actorName)}, <b>${escapeHtml(task.projectName)}</b> projesinde yeni bir görev açtı.</p>
${taskCardHtml(task)}
<p><a href="${link}" style="${BTN_STYLE}">Görevi aç</a></p>`,
    ),
  };
}

export function taskAssignedMail(opts: {
  to: string;
  name: string;
  assignerName: string;
  teamName?: string;
  task: MailTask;
}): MailMessage {
  const { task, teamName } = opts;
  const link = appUrl(task.path);
  const whom = teamName ? `${teamName} birimine` : "size";
  return {
    to: opts.to,
    subject: teamName
      ? `${teamName} birimine görev atandı: ${task.ref} ${task.title}`
      : `Size görev atandı: ${task.ref} ${task.title}`,
    text: `Merhaba ${opts.name},\n\n${opts.assignerName}, "${task.projectName}" projesinde ${whom} bir görev atadı.\n\n${taskCardText(task)}`,
    html: layout(
      teamName ? `${teamName} birimine görev atandı` : "Size görev atandı",
      `<p>Merhaba ${escapeHtml(opts.name)},</p>
<p>${escapeHtml(opts.assignerName)}, <b>${escapeHtml(task.projectName)}</b> projesinde ${escapeHtml(whom)} bir görev atadı.</p>
${taskCardHtml(task)}
<p><a href="${link}" style="${BTN_STYLE}">Görevi aç</a></p>`,
    ),
  };
}

/** Gorev detayindan "E-posta olarak gönder": tek gorevin tam icerigi + gonderenin notu. */
export function taskForwardMail(opts: {
  to: string;
  senderName: string;
  note: string;
  task: MailTask;
}): MailMessage {
  const { task } = opts;
  const link = appUrl(task.path);
  const noteText = opts.note ? `\n\nNot: ${opts.note}` : "";
  return {
    to: opts.to,
    subject: `${task.ref} ${task.title}`,
    text: `${opts.senderName} size Follow'dan bir görev iletti.${noteText}\n\n${taskCardText(task)}`,
    html: layout(
      "Size bir görev iletildi",
      `<p>${escapeHtml(opts.senderName)} size Follow'dan bir görev iletti.</p>
${noteHtml(opts.note)}
${taskCardHtml(task)}
<p><a href="${link}" style="${BTN_STYLE}">Görevi aç</a></p>
<p style="${MUTED_STYLE}">Bağlantı yalnızca şirket ağından ve projenin üyelerine açılır.</p>`,
    ),
  };
}

/** Listeden toplu gonderim: secilen gorevler tek e-postada tablo halinde. */
export function taskListMail(opts: {
  to: string;
  senderName: string;
  note: string;
  projectName: string;
  tasks: MailTask[];
}): MailMessage {
  const head = ["Kod", "Görev", "Durum", "Öncelik", "Atanan", "Termin"]
    .map((h) => `<th style="${HEAD_STYLE}">${h}</th>`)
    .join("");
  const body = opts.tasks
    .map(
      (t) => `<tr>
<td style="${CELL_STYLE};white-space:nowrap"><a href="${appUrl(t.path)}" style="color:${mailTokens.colorAccent700}">${escapeHtml(t.ref)}</a></td>
<td style="${CELL_STYLE};font-weight:600">${escapeHtml(t.title)}</td>
<td style="${CELL_STYLE}">${escapeHtml(t.statusLabel)}</td>
<td style="${CELL_STYLE}">${escapeHtml(t.priorityLabel)}</td>
<td style="${CELL_STYLE}">${escapeHtml(t.assigneeName ?? "—")}</td>
<td style="${CELL_STYLE};white-space:nowrap">${escapeHtml(day(t.dueDate))}</td>
</tr>`,
    )
    .join("");
  const textRows = opts.tasks
    .map(
      (t) =>
        `- ${t.ref} ${t.title} | ${t.statusLabel} | ${t.priorityLabel} | ${t.assigneeName ?? "—"} | ${day(t.dueDate)}\n  ${appUrl(t.path)}`,
    )
    .join("\n");
  const count = opts.tasks.length;
  const noteText = opts.note ? `\n\nNot: ${opts.note}` : "";
  return {
    to: opts.to,
    subject: `${opts.projectName}: ${count} görev`,
    text: `${opts.senderName} size "${opts.projectName}" projesinden ${count} görev iletti.${noteText}\n\n${textRows}`,
    html: layout(
      `${opts.projectName}: ${count} görev`,
      `<p>${escapeHtml(opts.senderName)} size <b>${escapeHtml(opts.projectName)}</b> projesinden ${count} görev iletti.</p>
${noteHtml(opts.note)}
<table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
<p style="${MUTED_STYLE}">Bağlantılar yalnızca şirket ağından ve projenin üyelerine açılır.</p>`,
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
  /** "dueSoon" icin vadeye kalan gun (varsayilan 1 = yarin). */
  daysLeft?: number;
}): MailMessage {
  const link = appUrl(opts.path);
  const daysLeft = opts.daysLeft ?? 1;
  // Vade gun hassasiyetinde, UTC gece yarisinda saklanir.
  const due = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" }).format(
    opts.dueDate,
  );
  const heading =
    opts.kind === "overdue"
      ? "Görevin vadesi geçti"
      : daysLeft === 1
        ? "Görevin vadesi yarın"
        : `Görevin vadesine ${daysLeft} gün kaldı`;
  const lead =
    opts.kind === "dueSoon"
      ? daysLeft === 1
        ? `Size atanan görevin bitiş tarihi yarın (${due}).`
        : `Size atanan görevin bitiş tarihine ${daysLeft} gün kaldı (${due}).`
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
