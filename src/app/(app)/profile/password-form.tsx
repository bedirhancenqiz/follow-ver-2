"use client";

import { useActionState } from "react";
import { changePasswordAction, type ProfileState } from "@/server/actions/profile";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function PasswordForm() {
  const [state, action, pending] = useActionState<ProfileState, FormData>(changePasswordAction, {});

  return (
    <form action={action} className="mt-4 space-y-4">
      <div>
        <Label htmlFor="currentPassword">Mevcut şifre</Label>
        <Input
          id="currentPassword"
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
        />
      </div>
      <div>
        <Label htmlFor="newPassword">Yeni şifre</Label>
        <Input
          id="newPassword"
          name="newPassword"
          type="password"
          required
          minLength={12}
          autoComplete="new-password"
        />
        <p className="text-muted mt-1 text-xs">
          En az 12 karakter; büyük harf, küçük harf ve rakam.
        </p>
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? "Güncelleniyor…" : "Şifreyi değiştir"}
      </Button>
    </form>
  );
}
