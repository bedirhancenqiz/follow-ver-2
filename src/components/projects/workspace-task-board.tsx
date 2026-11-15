"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import type { TaskPriority } from "@/generated/prisma/client";
import { dueLabel } from "@/lib/format";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS } from "@/lib/labels";
import { BOARD_STATUSES, type BoardStatus } from "@/lib/view-preference";
import { setTaskStatusAction } from "@/server/actions/tasks";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TeamChip } from "@/components/ui/team-chip";

const PRIORITY_BAR: Record<TaskPriority, string> = {
  LOW: "var(--color-neutral-300)",
  MEDIUM: "var(--color-neutral-400)",
  HIGH: "var(--color-accent-400)",
  URGENT: "var(--color-accent)",
};

/** Sunucuda avatarUrl() ile cozulmus, istemciye hazir gorev karti. */
export type WorkspaceTaskCard = {
  id: string;
  number: number;
  title: string;
  status: BoardStatus | "CANCELLED";
  priority: TaskPriority;
  dueDate: Date | null;
  project: { id: string; key: string; name: string };
  assignee: { name: string; avatar: string | null } | null;
  team: { id: string; name: string; color: string } | null;
};

/**
 * Projeler-arasi pano. Proje icindeki panodan farki: kartlar farkli projelerden gelebilir,
 * bu yuzden sutun icinde siralama (position) anlamli degil — surukleme yalnizca durum
 * degistirir (setTaskStatusAction), proje panosundaki gibi sira numarasi tasimaz.
 */
export function WorkspaceTaskBoard({ tasks }: { tasks: WorkspaceTaskCard[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);
  const dndId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const columns: Record<BoardStatus, WorkspaceTaskCard[]> = {
    TODO: [],
    IN_PROGRESS: [],
    IN_REVIEW: [],
    DONE: [],
  };
  for (const task of tasks) {
    if (task.status in columns) columns[task.status as BoardStatus].push(task);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const nextStatus = String(over.id) as BoardStatus;
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === nextStatus) return;

    startTransition(async () => {
      await setTaskStatusAction(taskId, nextStatus);
      router.refresh();
    });
  }

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) : null;

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div
        className={`grid auto-cols-[minmax(240px,1fr)] grid-flow-col overflow-x-auto ${pending ? "opacity-70" : ""}`}
      >
        {BOARD_STATUSES.map((status) => (
          <Column key={status} status={status} tasks={columns[status]} activeId={activeId} />
        ))}
      </div>
      {activeTask && <div className="hidden">{activeTask.title}</div>}
    </DndContext>
  );
}

function Column({
  status,
  tasks,
  activeId,
}: {
  status: BoardStatus;
  tasks: WorkspaceTaskCard[];
  activeId: string | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <section
      ref={setNodeRef}
      className={`flex min-h-[60vh] flex-col gap-3 border-r border-[var(--color-divider)] p-4 ${
        isOver ? "bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]" : ""
      }`}
    >
      <h3 className="font-heading flex items-center justify-between border-b-2 border-[var(--color-divider)] pb-2 text-[13px] font-extrabold tracking-[0.04em] uppercase">
        {STATUS_LABELS[status]}
        <span className="text-muted text-xs font-normal normal-case">{tasks.length}</span>
      </h3>
      <ul className="flex flex-1 flex-col gap-3">
        {tasks.map((task) => (
          <Card key={task.id} task={task} dragging={task.id === activeId} />
        ))}
      </ul>
      {tasks.length === 0 && (
        <div className="text-muted border-t border-dashed border-[var(--color-divider)] py-2 text-xs">
          Kartı buraya sürükle
        </div>
      )}
    </section>
  );
}

function Card({ task, dragging }: { task: WorkspaceTaskCard; dragging: boolean }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: task.id });
  const due = task.dueDate ? dueLabel(task.dueDate, task.status === "DONE") : null;
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 10 }
    : undefined;

  return (
    <li
      ref={setNodeRef}
      style={{ ...style, opacity: dragging ? 0.4 : 1 }}
      {...attributes}
      {...listeners}
    >
      <Link
        href={`/projects/${task.project.id}/tasks/${task.id}`}
        className="block cursor-grab"
        style={{ borderLeftColor: PRIORITY_BAR[task.priority] }}
        onClick={(event) => dragging && event.preventDefault()}
      >
        <article className="flex flex-col gap-2 border-l-[3px] bg-[var(--color-surface)] p-3 shadow-[var(--shadow-sm)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] tracking-wide text-[var(--color-accent-700)]">
              {task.project.key}-{task.number}
            </span>
            {task.priority === "URGENT" && (
              <Badge tone={PRIORITY_TONES.URGENT}>{PRIORITY_LABELS.URGENT}</Badge>
            )}
          </div>
          <p className="font-heading text-sm leading-tight font-extrabold">{task.title}</p>
          <p className="text-muted text-xs">{task.project.name}</p>
          {task.team && (
            <span>
              <TeamChip name={task.team.name} color={task.team.color} />
            </span>
          )}
          <div className="flex items-center justify-between gap-2">
            {task.assignee ? (
              <span title={task.assignee.name} className="flex shrink-0">
                <Avatar
                  name={task.assignee.name}
                  src={task.assignee.avatar}
                  size={22}
                  variant="soft"
                />
                <span className="sr-only">{task.assignee.name}</span>
              </span>
            ) : (
              <span />
            )}
            {due && (
              <span
                className={`shrink-0 text-xs ${
                  due.alert ? "text-[var(--color-accent-700)]" : "text-muted"
                }`}
              >
                {due.text}
              </span>
            )}
          </div>
        </article>
      </Link>
    </li>
  );
}
