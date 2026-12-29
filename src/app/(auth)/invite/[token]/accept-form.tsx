"use client";

import { useActionState } from "react";
import { acceptInvitationAction, type AcceptState } from "@/server/actions/invitation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function AcceptInvitationForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<AcceptState, FormData>(
    acceptInvitationAction,
    {},
  );
  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <Label htmlFor="name">Ad Soyad</Label>
        <Input id="name" name="name" required minLength={2} autoComplete="name" />
      </div>
      <div>
        <Label htmlFor="password">Şifre</Label>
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
        {pending ? "Oluşturuluyor…" : "Hesabımı oluştur"}
      </Button>
    </form>
  );
}
