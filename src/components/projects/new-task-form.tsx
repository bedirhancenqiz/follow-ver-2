"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { PlusIcon } from "@/components/layout/nav-icons";
import { TaskForm } from "./task-form";

export function NewTaskForm({
  projectId,
  members,
  teams,
  openByDefault = false,
}: {
  projectId: string;
  members: { id: string; name: string }[];
  teams: { id: string; name: string; color: string }[];
  openByDefault?: boolean;
}) {
  const [open, setOpen] = useState(openByDefault);
  const toast = useToast();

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
            teams={teams}
            mode="create"
            onCancel={() => setOpen(false)}
            onSaved={(message) => {
              // Pencere kapanir, sonuc sag altta kisa bir bildirimle gosterilir.
              setOpen(false);
              toast.show(message);
            }}
          />
        </Modal>
      )}
    </>
  );
}
