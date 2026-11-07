"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { PlusIcon } from "@/components/layout/nav-icons";

/**
 * "Yeni görev" sol menüde her sayfadan erişilebilir ama projesiz görev olmaz: önce proje
 * seçtirir, sonra o projenin kendi (zaten var olan, yetki/üyelik doğrulamalı) formunu açar.
 */
export function NewTaskProjectPicker({
  projects,
  triggerClassName,
  openByDefault = false,
}: {
  projects: { id: string; key: string; name: string }[];
  triggerClassName: string;
  openByDefault?: boolean;
}) {
  const [open, setOpen] = useState(openByDefault);
  const router = useRouter();

  return (
    <>
      <button type="button" className={triggerClassName} onClick={() => setOpen(true)}>
        <PlusIcon />
        Yeni görev
      </button>
      {open && (
        <Modal title="Yeni görev — proje seçin" onClose={() => setOpen(false)} width={420}>
          {projects.length === 0 ? (
            <p className="text-muted text-sm">Üyesi olduğunuz bir proje yok.</p>
          ) : (
            <ul className="flex flex-col">
              {projects.map((project) => (
                <li
                  key={project.id}
                  className="border-b border-[var(--color-divider)] last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      router.push(`/projects/${project.id}?new=1`);
                    }}
                    className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
                  >
                    <span className="text-[11px] tracking-wide text-[var(--color-accent-700)]">
                      {project.key}
                    </span>
                    <span className="text-sm font-semibold">{project.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </>
  );
}
