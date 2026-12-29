"use client";

import { useActionState } from "react";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = { step: "password" };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const totpStep = state.step === "totp";

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4" key={state.stamp ?? "login"}>
      <input type="hidden" name="step" value={totpStep ? "totp" : "password"} />
      {totpStep ? (
        <>
          <input type="hidden" name="email" value={state.values?.email ?? ""} />
          <input type="hidden" name="password" value={state.values?.password ?? ""} />
          <p className="text-sm">
            Google Authenticator uygulamasındaki 6 haneli doğrulama kodunu girin.
          </p>
          <div>
            <Label htmlFor="totp">Doğrulama kodu</Label>
            <Input
              id="totp"
              name="totp"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              autoFocus
              maxLength={8}
            />
          </div>
        </>
      ) : (
        <>
          <div>
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              defaultValue={state.values?.email ?? ""}
            />
          </div>
          <div>
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
        </>
      )}

      {state.error && <Alert kind="error">{state.error}</Alert>}

      <Button type="submit" disabled={pending} className="w-full justify-center">
        {pending ? "Kontrol ediliyor…" : totpStep ? "Giriş yap" : "Devam et"}
      </Button>
    </form>
  );
}
