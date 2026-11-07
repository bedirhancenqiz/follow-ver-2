"use client";

import { useActionState } from "react";
import { requestPasswordResetAction, type ResetState } from "@/server/actions/password-reset";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function ForgotForm() {
  const [state, action, pending] = useActionState<ResetState, FormData>(
    requestPasswordResetAction,
    {},
  );

  return (
    <form action={action} className="mt-6 space-y-4">
      <div>
        <Label htmlFor="email">E-posta</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Gönderiliyor…" : "Bağlantı gönder"}
      </Button>
    </form>
  );
}
