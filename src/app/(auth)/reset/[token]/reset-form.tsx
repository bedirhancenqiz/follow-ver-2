"use client";

import { useActionState } from "react";
import { resetPasswordWithTokenAction, type ResetState } from "@/server/actions/password-reset";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(
    resetPasswordWithTokenAction,
    {},
  );

  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <Label htmlFor="password">Yeni şifre</Label>
        <Input
          id="password"
          name="password"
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
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Kaydediliyor…" : "Şifreyi güncelle"}
      </Button>
    </form>
  );
}
