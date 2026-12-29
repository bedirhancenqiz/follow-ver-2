"use client";

import { useActionState } from "react";
import { resetPasswordAction, type ActionState } from "@/server/actions/users";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";

export function ResetPasswordForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(resetPasswordAction, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="userId" value={userId} />
      <div>
        <Label htmlFor={`reset-password-${userId}`}>Yeni geçici şifre</Label>
        <Input
          id={`reset-password-${userId}`}
          name="password"
          type="text"
          required
          minLength={12}
          placeholder="En az 12 karakter"
          autoComplete="off"
        />
      </div>
      <Checkbox name="sendMail" defaultChecked label="E-posta ile bildir" />
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Kaydediliyor…" : "Şifreyi kaydet"}
      </Button>
    </form>
  );
}
