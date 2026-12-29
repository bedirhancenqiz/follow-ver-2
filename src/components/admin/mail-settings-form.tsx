"use client";

import { useActionState } from "react";
import {
  saveMailSettingsAction,
  sendTestMailAction,
  type MailAdminState,
} from "@/server/actions/mail-admin";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function MailSettingsForm({
  initial,
  configured,
}: {
  initial: {
    useEnvFallback: boolean;
    smtpHost: string;
    smtpPort: number;
    smtpSecure: boolean;
    smtpUser: string;
    smtpPasswordSet?: boolean;
    smtpFrom: string;
    allowedDomains: string;
    brandName: string;
    accentColor: string;
    footerText: string;
  };
  configured: boolean;
}) {
  const [state, action, pending] = useActionState<MailAdminState, FormData>(
    saveMailSettingsAction,
    {},
  );
  const [testState, testAction, testPending] = useActionState<MailAdminState, FormData>(
    sendTestMailAction,
    {},
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="panel-card">
        <h2 className="font-heading text-xl font-extrabold">E-posta sunucusu (SMTP)</h2>
        <p className="text-muted mt-1 text-sm">
          Görev atamaları ve vade hatırlatmaları bu ayarlarla gönderilir.
          <span
            className={`ml-2 font-semibold ${
              configured ? "text-[var(--color-success-solid)]" : "text-[var(--color-warning-solid)]"
            }`}
          >
            {configured ? "● Yapılandırıldı" : "● Henüz yapılandırılmadı"}
          </span>
        </p>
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
        <form action={action} className="mt-4 flex flex-col gap-4">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="useEnvFallback"
              defaultChecked={initial.useEnvFallback}
              className="size-4 accent-[var(--color-accent)]"
            />
            <span>.env dosyasındaki SMTP değerlerini yedek olarak kullan</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="SMTP sunucusu"
              name="smtpHost"
              defaultValue={initial.smtpHost}
              placeholder="mail.sirket.local"
            />
            <Field
              label="Port"
              name="smtpPort"
              type="number"
              defaultValue={String(initial.smtpPort)}
            />
            <Field label="Kullanıcı" name="smtpUser" defaultValue={initial.smtpUser} />
            <Field
              label={initial.smtpPasswordSet ? "Şifre (kayıtlı, boş = değişmez)" : "Şifre"}
              name="smtpPassword"
              type="password"
              autoComplete="new-password"
            />
            <Field
              label="Gönderen (From)"
              name="smtpFrom"
              defaultValue={initial.smtpFrom}
              className="sm:col-span-2"
            />
            <Field
              label="İzinli alan adları (virgülle)"
              name="allowedDomains"
              defaultValue={initial.allowedDomains}
              className="sm:col-span-2"
            />
          </div>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="smtpSecure"
              defaultChecked={initial.smtpSecure}
              className="size-4 accent-[var(--color-accent)]"
            />
            <span>TLS/SSL (SMTP_SECURE)</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Marka adı" name="brandName" defaultValue={initial.brandName} />
            <Field label="Vurgu rengi" name="accentColor" defaultValue={initial.accentColor} />
            <Field
              label="Altbilgi metni"
              name="footerText"
              defaultValue={initial.footerText}
              className="sm:col-span-2"
            />
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Kaydediliyor…" : "SMTP ayarlarını kaydet"}
          </Button>
        </form>
      </div>

      <div className="panel-card">
        <h3 className="font-heading text-lg font-extrabold">Test e-postası</h3>
        <p className="text-muted mt-1 text-sm">Kayıtlı ayarlarla kendinize deneme gönderin.</p>
        {testState.error && (
          <div className="mt-3">
            <Alert kind="error">{testState.error}</Alert>
          </div>
        )}
        {testState.ok && testState.message && (
          <div className="mt-3">
            <Alert kind="success">{testState.message}</Alert>
          </div>
        )}
        <form action={testAction} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <Label htmlFor="test-to">Alıcı</Label>
            <Input id="test-to" name="to" type="email" required placeholder="siz@sirket.local" />
          </div>
          <Button type="submit" variant="secondary" disabled={testPending}>
            {testPending ? "Gönderiliyor…" : "Test gönder"}
          </Button>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  placeholder,
  className = "",
  autoComplete,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  type?: string;
  placeholder?: string;
  className?: string;
  autoComplete?: string;
}) {
  return (
    <div className={className}>
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
    </div>
  );
}
