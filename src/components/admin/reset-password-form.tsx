"use client";

import { useActionState, useState } from "react";
import { resetPasswordAction, type ActionState } from "@/server/actions/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function ResetPasswordForm({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(resetPasswordAction, {});

  if (!open) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Şifre sıfırla
      </Button>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="userId" value={userId} />
      <div className="flex items-center gap-2">
        <Input
          name="password"
          type="text"
          required
          minLength={8}
          placeholder="Yeni geçici şifre"
          className="w-44"
          autoComplete="off"
        />
        <Button type="submit" size="sm" disabled={pending}>
          Kaydet
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Vazgeç
        </Button>
      </div>
      <label className="flex items-center gap-2 text-xs text-zinc-600">
        <input type="checkbox" name="sendMail" defaultChecked /> E-posta ile bildir
      </label>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
    </form>
  );
}
