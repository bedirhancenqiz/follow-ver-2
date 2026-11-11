"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TaskForm, type TaskFormValues } from "./task-form";

export function TaskEditForm({
  projectId,
  members,
  tags,
  values,
}: {
  projectId: string;
  members: { id: string; name: string }[];
  tags: { id: string; name: string; color: string }[];
  values: TaskFormValues;
}) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Düzenle
      </Button>
    );
  }

  return (
    <div className="border-t border-[var(--color-divider)] pt-4">
      <TaskForm
        idPrefix={`task-${values.taskId}`}
        projectId={projectId}
        members={members}
        tags={tags}
        mode="edit"
        values={values}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
