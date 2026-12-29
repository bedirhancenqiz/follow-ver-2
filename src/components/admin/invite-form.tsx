"use client";

import { useActionState } from "react";
import { inviteUserAction, type ActionState } from "@/server/actions/users";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import type { TeamOption } from "@/server/queries/teams";
import { TeamPicker } from "./team-picker";

export function InviteForm({
  teams,
  canGrantSuperAdmin = false,
}: {
  teams: TeamOption[];
  canGrantSuperAdmin?: boolean;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(inviteUserAction, {});
  return (
    <form action={action} className="space-y-3">
      <div>
        <Label htmlFor="invite-email">E-posta</Label>
        <Input
          id="invite-email"
          name="email"
          type="email"
          required
          placeholder="kisi@sirket.local"
        />
      </div>
      <div>
        <Label htmlFor="invite-role">Rol</Label>
        <Select id="invite-role" name="role" defaultValue="MEMBER">
          <option value="MEMBER">Üye</option>
          <option value="ADMIN">Yönetici</option>
          {canGrantSuperAdmin && <option value="SUPER_ADMIN">Süper yönetici</option>}
        </Select>
      </div>
      <TeamPicker teams={teams} />
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? "Gönderiliyor…" : "Davet gönder"}
      </Button>
    </form>
  );
}
