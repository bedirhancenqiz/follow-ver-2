"use client";

import { useActionState } from "react";
import { addProjectMemberAction, type ProjectState } from "@/server/actions/projects";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function AddMemberForm({
  projectId,
  users,
}: {
  projectId: string;
  users: { id: string; name: string; email: string }[];
}) {
  const [state, action, pending] = useActionState<ProjectState, FormData>(
    addProjectMemberAction,
    {},
  );

  if (users.length === 0) {
    return <p className="text-xs text-zinc-500">Eklenebilecek başka aktif kullanıcı yok.</p>;
  }

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="flex flex-wrap gap-2">
        <Select name="userId" required defaultValue="" className="max-w-56">
          <option value="" disabled>
            Kullanıcı seçin
          </option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name} ({user.email})
            </option>
          ))}
        </Select>
        <Select name="role" defaultValue="MEMBER" className="max-w-32">
          <option value="MEMBER">Üye</option>
          <option value="OWNER">Sahip</option>
        </Select>
        <Button type="submit" size="md" disabled={pending}>
          {pending ? "Ekleniyor…" : "Ekle"}
        </Button>
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
    </form>
  );
}
