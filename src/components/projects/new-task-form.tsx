"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TaskForm } from "./task-form";

export function NewTaskForm({
  projectId,
  members,
  tags,
}: {
  projectId: string;
  members: { id: string; name: string }[];
  tags: { id: string; name: string; color: string }[];
}) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        Yeni görev
      </Button>
    );
  }

  return (
    <div className="w-full rounded-xl border border-zinc-200 bg-white p-5">
      <h2 className="mb-3 font-medium text-zinc-900">Yeni görev</h2>
      <TaskForm
        idPrefix="new-task"
        projectId={projectId}
        members={members}
        tags={tags}
        mode="create"
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
