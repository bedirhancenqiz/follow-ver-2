"use client";

import { useActionState } from "react";
import { updateProfileAction, type ProfileState } from "@/server/actions/profile";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function ProfileForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfileAction, {});

  return (
    <form action={action} className="mt-2 space-y-4">
      <div>
        <Label htmlFor="name">Ad Soyad</Label>
        <Input
          id="name"
          name="name"
          required
          minLength={2}
          defaultValue={defaultName}
          autoComplete="name"
        />
      </div>
      <div>
        <Label htmlFor="avatar">Avatar</Label>
        <input
          id="avatar"
          name="avatar"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="text-muted w-full text-sm file:mr-3 file:cursor-pointer file:border file:border-[var(--color-divider)] file:bg-[var(--color-surface)] file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-[var(--color-text)] hover:file:border-[var(--color-accent)]"
        />
        <p className="text-muted mt-1 text-xs">PNG, JPEG, WEBP veya GIF; en fazla 2 MB.</p>
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? "Kaydediliyor…" : "Kaydet"}
      </Button>
    </form>
  );
}
