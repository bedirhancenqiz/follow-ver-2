"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PlusIcon } from "@/components/layout/nav-icons";
import { TaskForm } from "./task-form";

export function NewTaskForm({
  projectId,
  members,
  tags,
  openByDefault = false,
}: {
  projectId: string;
  members: { id: string; name: string }[];
  tags: { id: string; name: string; color: string }[];
  openByDefault?: boolean;
}) {
  const [open, setOpen] = useState(openByDefault);

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <PlusIcon />
        Yeni görev
      </Button>
      {open && (
        <Modal title="Yeni görev" onClose={() => setOpen(false)}>
          <TaskForm
            idPrefix="new-task"
            projectId={projectId}
            members={members}
            tags={tags}
            mode="create"
            onCancel={() => setOpen(false)}
          />
        </Modal>
      )}
    </>
  );
}
