"use client";

import { useActionState, useState } from "react";
import { createUserAction, type ActionState } from "@/server/actions/users";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import type { TeamOption } from "@/server/queries/teams";
import { TeamPicker } from "./team-picker";

const LOWER = "abcdefghjkmnpqrstuvwxyz";
const UPPER = "ABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const ALPHABET = LOWER + UPPER + DIGITS;
function randomPassword(len = 16) {
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  const chars = [
    LOWER[arr[0]! % LOWER.length]!,
    UPPER[arr[1]! % UPPER.length]!,
    DIGITS[arr[2]! % DIGITS.length]!,
  ];
  for (let i = 3; i < len; i++) chars.push(ALPHABET[arr[i]! % ALPHABET.length]!);
  return chars.join("");
}

export function CreateUserForm({
  teams,
  canGrantSuperAdmin = false,
}: {
  teams: TeamOption[];
  canGrantSuperAdmin?: boolean;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createUserAction, {});
  const [password, setPassword] = useState("");

  return (
    <form action={action} className="space-y-3">
      <div>
        <Label htmlFor="cu-name">Ad Soyad</Label>
        <Input id="cu-name" name="name" required minLength={2} />
      </div>
      <div>
        <Label htmlFor="cu-email">E-posta</Label>
        <Input id="cu-email" name="email" type="email" required />
      </div>
      <div>
        <Label htmlFor="cu-role">Rol</Label>
        <Select id="cu-role" name="role" defaultValue="MEMBER">
          <option value="MEMBER">Üye</option>
          <option value="ADMIN">Yönetici</option>
          {canGrantSuperAdmin && <option value="SUPER_ADMIN">Süper yönetici</option>}
        </Select>
      </div>
      <TeamPicker teams={teams} />
      <div>
        <Label htmlFor="cu-password">Geçici şifre</Label>
        <div className="flex gap-2">
          <Input
            id="cu-password"
            name="password"
            type="text"
            required
            minLength={12}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="off"
          />
          <Button type="button" variant="secondary" onClick={() => setPassword(randomPassword())}>
            Üret
          </Button>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="sendMail" defaultChecked /> Giriş bilgilerini e-posta ile
        gönder
      </label>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? "Oluşturuluyor…" : "Kullanıcı oluştur"}
      </Button>
    </form>
  );
}
