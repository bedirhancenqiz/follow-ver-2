"use client";

import { useActionState } from "react";
import { confirmTotpAction, type TotpState } from "@/server/actions/totp";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function SetupTotpForm() {
  const [state, action, pending] = useActionState<TotpState, FormData>(confirmTotpAction, {});

  return (
    <form action={action} className="mt-4 flex flex-col gap-4">
      <div>
        <Label htmlFor="totp-confirm-code">Uygulamadaki 6 haneli kod</Label>
        <Input
          id="totp-confirm-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          autoFocus
        />
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <Button type="submit" disabled={pending} className="w-full justify-center">
        {pending ? "Doğrulanıyor…" : "Kaydı tamamla"}
      </Button>
    </form>
  );
}
