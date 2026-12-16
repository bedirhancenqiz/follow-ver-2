"use client";

import { useActionState } from "react";
import { saveMailTemplateAction, type MailAdminState } from "@/server/actions/mail-admin";
import type { MailTemplateKey } from "@/generated/prisma/client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const LABELS: Record<MailTemplateKey, string> = {
  TASK_ASSIGNED: "Görev atandı",
  TASK_CREATED: "Yeni görev açıldı",
  TASK_STATUS_CHANGED: "Durum değişti",
  DUE_REMINDER: "Vade hatırlatması",
  MENTIONED: "Etiketlendi",
  INVITATION: "Davet",
  PASSWORD_RESET: "Şifre sıfırlama",
  ACCOUNT_CREATED: "Hesap oluşturuldu",
  TASK_FORWARD: "Görev iletildi",
  DIGEST: "Günlük özet",
};

function TemplateCard({
  tpl,
}: {
  tpl: {
    key: MailTemplateKey;
    enabled: boolean;
    subjectTemplate: string;
    introHtml: string;
    customized: boolean;
  };
}) {
  const [state, action, pending] = useActionState<MailAdminState, FormData>(
    saveMailTemplateAction,
    {},
  );

  return (
    <details className="panel-card group" open={tpl.customized}>
      <summary className="font-heading cursor-pointer list-none text-base font-extrabold">
        {LABELS[tpl.key]}
        {!tpl.enabled && <span className="text-muted ml-2 text-xs font-normal">(kapalı)</span>}
      </summary>
      {state.error && (
        <div className="mt-3">
          <Alert kind="error">{state.error}</Alert>
        </div>
      )}
      {state.ok && state.message && (
        <div className="mt-3">
          <Alert kind="success">{state.message}</Alert>
        </div>
      )}
      <form action={action} className="mt-4 flex flex-col gap-3">
        <input type="hidden" name="key" value={tpl.key} />
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={tpl.enabled}
            className="size-4 accent-[var(--color-accent)]"
          />
          <span>Bu şablonu kullan</span>
        </label>
        <div>
          <Label htmlFor={`sub-${tpl.key}`}>Konu satırı</Label>
          <Input
            id={`sub-${tpl.key}`}
            name="subjectTemplate"
            defaultValue={tpl.subjectTemplate}
            required
          />
          <p className="text-muted mt-1 text-xs">
            Değişkenler: {"{{name}}"}, {"{{taskRef}}"}, {"{{taskTitle}}"}, {"{{projectName}}"},{" "}
            {"{{assignerName}}"}, {"{{actorName}}"} …
          </p>
        </div>
        <div>
          <Label htmlFor={`intro-${tpl.key}`}>Giriş HTML (isteğe bağlı)</Label>
          <textarea
            id={`intro-${tpl.key}`}
            name="introHtml"
            defaultValue={tpl.introHtml}
            rows={4}
            className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-light)]"
          />
        </div>
        <Button type="submit" size="sm" disabled={pending} className="self-start">
          {pending ? "Kaydediliyor…" : "Şablonu kaydet"}
        </Button>
      </form>
    </details>
  );
}

export function MailTemplatesEditor({
  templates,
}: {
  templates: {
    key: MailTemplateKey;
    enabled: boolean;
    subjectTemplate: string;
    introHtml: string;
    customized: boolean;
  }[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted text-sm">
        Konu ve giriş metinlerini markanıza göre özelleştirin. Gövde (görev kartı) otomatik eklenir.
      </p>
      {templates.map((tpl) => (
        <TemplateCard key={tpl.key} tpl={tpl} />
      ))}
    </div>
  );
}
