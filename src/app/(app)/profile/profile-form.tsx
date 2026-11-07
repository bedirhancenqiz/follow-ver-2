"use client";

import { useActionState } from "react";
import { updateProfileAction, type ProfileState } from "@/server/actions/profile";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function ProfileForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfileAction, {});

  return (
    <form action={action} className="mt-5 space-y-4">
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
          className="w-full text-sm text-zinc-600 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:text-zinc-800 hover:file:bg-zinc-100"
        />
        <p className="mt-1 text-xs text-zinc-500">PNG, JPEG, WEBP veya GIF; en fazla 2 MB.</p>
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? "Kaydediliyor…" : "Kaydet"}
      </Button>
    </form>
  );
}
