"use client";

import { useActionState, useState } from "react";
import {
  addTeamMemberAction,
  createTeamAction,
  updateTeamAction,
  type TeamState,
} from "@/server/actions/teams";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

/** Onerilen birim renkleri (takvimdeki kisi renkleriyle ayni aile, SPEC.md §3.3). */
const SUGGESTED_COLORS = ["#1e40af", "#9a3412", "#6b21a8", "#115e59", "#9d174d", "#3f6212"];

function ColorField({ id, defaultValue }: { id: string; defaultValue: string }) {
  return (
    <div>
      <Label htmlFor={id}>Renk</Label>
      <input
        id={id}
        name="color"
        type="color"
        defaultValue={defaultValue}
        list={`${id}-suggested`}
        className="h-9 w-14 cursor-pointer border border-[var(--color-divider)] bg-[var(--color-surface)] p-1"
      />
      <datalist id={`${id}-suggested`}>
        {SUGGESTED_COLORS.map((color) => (
          <option key={color} value={color} />
        ))}
      </datalist>
    </div>
  );
}

export function CreateTeamForm({ nextColor }: { nextColor: string }) {
  const toast = useToast();
  const [state, action, pending] = useActionState<TeamState, FormData>(async (prev, formData) => {
    const result = await createTeamAction(prev, formData);
    if (result.ok && result.message) toast.show(result.message);
    return result;
  }, {});

  return (
    <form action={action} key={state.ok ? state.stamp : "form"} className="flex flex-col gap-3">
      <div className="grid gap-3 min-[901px]:grid-cols-[1fr_auto]">
        <div>
          <Label htmlFor="team-name">Birim adı</Label>
          <Input
            id="team-name"
            name="name"
            required
            minLength={2}
            maxLength={40}
            placeholder="Yazılım"
          />
        </div>
        <ColorField id="team-color" defaultValue={nextColor} />
      </div>
      <div>
        <Label htmlFor="team-description">Açıklama (isteğe bağlı)</Label>
        <Input
          id="team-description"
          name="description"
          maxLength={200}
          placeholder="Ürün geliştirme ekibi"
        />
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Oluşturuluyor…" : "Birim oluştur"}
        </Button>
      </div>
    </form>
  );
}

export function EditTeamForm({
  team,
}: {
  team: { id: string; name: string; color: string; description: string | null };
}) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const [state, action, pending] = useActionState<TeamState, FormData>(async (prev, formData) => {
    const result = await updateTeamAction(prev, formData);
    if (result.ok) {
      setOpen(false);
      toast.show(result.message ?? "Birim güncellendi.");
    }
    return result;
  }, {});

  if (!open) {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Düzenle
      </Button>
    );
  }

  return (
    <form
      action={action}
      className="flex w-full flex-col gap-3 border-t border-[var(--color-divider)] pt-3"
    >
      <input type="hidden" name="teamId" value={team.id} />
      <div className="grid gap-3 min-[901px]:grid-cols-[1fr_auto]">
        <div>
          <Label htmlFor={`team-${team.id}-name`}>Birim adı</Label>
          <Input
            id={`team-${team.id}-name`}
            name="name"
            required
            minLength={2}
            maxLength={40}
            defaultValue={team.name}
          />
        </div>
        <ColorField id={`team-${team.id}-color`} defaultValue={team.color} />
      </div>
      <div>
        <Label htmlFor={`team-${team.id}-description`}>Açıklama</Label>
        <Input
          id={`team-${team.id}-description`}
          name="description"
          maxLength={200}
          defaultValue={team.description ?? ""}
        />
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Vazgeç
        </Button>
      </div>
    </form>
  );
}

export function AddTeamMemberForm({
  teamId,
  candidates,
}: {
  teamId: string;
  candidates: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<TeamState, FormData>(addTeamMemberAction, {});

  if (candidates.length === 0) {
    return <p className="text-muted text-xs">Eklenebilecek başka aktif kullanıcı yok.</p>;
  }

  return (
    <form action={action} key={state.stamp ?? 0} className="flex flex-col gap-2">
      <input type="hidden" name="teamId" value={teamId} />
      <div className="flex gap-2">
        <Select name="userId" aria-label="Birime eklenecek kişi" defaultValue="" required>
          <option value="" disabled>
            Kişi seçin
          </option>
          {candidates.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </Select>
        <Button type="submit" size="sm" disabled={pending}>
          Ekle
        </Button>
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}
