"use client";

import { useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { TaskPriority } from "@/generated/prisma/client";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS } from "@/lib/labels";
import { BOARD_STATUSES, isBoardStatus, type BoardStatus } from "@/lib/view-preference";
import { moveTaskAction } from "@/server/actions/tasks";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";

export type BoardCard = {
  id: string;
  number: number;
  title: string;
  status: BoardStatus;
  priority: TaskPriority;
  dueLabel: string | null;
  overdue: boolean;
  assignee: { name: string; avatar: string | null } | null;
  tags: { id: string; name: string; color: string }[];
};

export type BoardColumns = Record<BoardStatus, BoardCard[]>;

/** Oncelik kart kenarindaki renk seridiyle gosterilir (SPEC.md §5.3 PRIO_BAR). */
const PRIORITY_BAR: Record<TaskPriority, string> = {
  LOW: "var(--color-neutral-300)",
  MEDIUM: "var(--color-neutral-400)",
  HIGH: "var(--color-accent-400)",
  URGENT: "var(--color-accent)",
};

export function TaskBoard({
  projectKey,
  projectId,
  query,
  selectedTaskId,
  columns: serverColumns,
  version,
  readOnly,
}: {
  projectKey: string;
  projectId: string;
  query: string;
  selectedTaskId?: string;
  columns: BoardColumns;
  /** Sunucu verisinin surumu (gorev id + guncellenme zamani); degisince pano tazelenir. */
  version: string;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // dnd-kit erisilebilirlik id'lerini modul sayaciyla uretir; sabit id verilmezse sunucu
  // ve istemci farkli "DndDescribedBy-N" basar ve hydration uyumsuzlugu olur.
  const dndId = useId();

  // Sunucudan yeni veri geldiginde (filtre, revalidate) pano tazelenir. Karsilastirma
  // render sirasinda yapilir; iyimser guncelleme aradaki surede korunur.
  const [state, setState] = useState({ signature: version, columns: serverColumns });
  if (state.signature !== version) {
    setState({ signature: version, columns: serverColumns });
  }
  const columns = state.columns;
  const setColumns = (next: BoardColumns | ((prev: BoardColumns) => BoardColumns)) =>
    setState((prev) => ({
      ...prev,
      columns: typeof next === "function" ? next(prev.columns) : next,
    }));

  // Surukleme baslarken alinan anlik goruntu; sunucu hata dondururse buna donulur.
  const snapshot = useRef<BoardColumns>(serverColumns);

  const sensors = useSensors(
    // Kucuk hareketler tiklama sayilir; boylece kart baglantisi calismaya devam eder.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function containerOf(id: string, source: BoardColumns): BoardStatus | null {
    if (isBoardStatus(id)) return id;
    return BOARD_STATUSES.find((status) => source[status].some((card) => card.id === id)) ?? null;
  }

  function handleDragStart(event: DragStartEvent) {
    snapshot.current = columns;
    setActiveId(String(event.active.id));
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);

    setColumns((prev) => {
      const from = containerOf(activeId, prev);
      const to = containerOf(overId, prev);
      if (!from || !to || from === to) return prev;

      const card = prev[from].find((item) => item.id === activeId);
      if (!card) return prev;

      const overIndex = prev[to].findIndex((item) => item.id === overId);
      const insertAt = overIndex >= 0 ? overIndex : prev[to].length;

      return {
        ...prev,
        [from]: prev[from].filter((item) => item.id !== activeId),
        [to]: [
          ...prev[to].slice(0, insertAt),
          { ...card, status: to },
          ...prev[to].slice(insertAt),
        ],
      };
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    const taskId = String(active.id);

    if (!over) {
      setColumns(snapshot.current);
      return;
    }

    const target = containerOf(String(over.id), columns);
    if (!target) {
      setColumns(snapshot.current);
      return;
    }

    let next = columns;
    const oldIndex = columns[target].findIndex((card) => card.id === taskId);
    const overIndex = columns[target].findIndex((card) => card.id === String(over.id));
    if (oldIndex !== -1 && overIndex !== -1 && oldIndex !== overIndex) {
      next = { ...columns, [target]: arrayMove(columns[target], oldIndex, overIndex) };
      setColumns(next);
    }

    const orderedIds = next[target].map((card) => card.id);
    const before = snapshot.current;
    const unchanged =
      before[target].length === orderedIds.length &&
      before[target].every((card, index) => card.id === orderedIds[index]);
    if (unchanged) return;

    startTransition(async () => {
      const result = await moveTaskAction({ taskId, status: target, orderedIds });
      if (result.ok) {
        setError(null);
        router.refresh();
      } else {
        // Iyimser guncelleme geri alinir.
        setColumns(before);
        setError(result.error);
      }
    });
  }

  const activeCard = activeId
    ? BOARD_STATUSES.flatMap((status) => columns[status]).find((card) => card.id === activeId)
    : null;

  const board = (
    <div
      className={`grid auto-cols-[minmax(220px,1fr)] grid-flow-col overflow-x-auto ${pending ? "opacity-70" : ""}`}
    >
      {BOARD_STATUSES.map((status) => (
        <BoardColumn
          key={status}
          status={status}
          cards={columns[status]}
          projectKey={projectKey}
          projectId={projectId}
          query={query}
          selectedTaskId={selectedTaskId}
          draggable={!readOnly}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-3">
      {error && <Alert kind="error">{error}</Alert>}
      {readOnly ? (
        board
      ) : (
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={() => {
            setActiveId(null);
            setColumns(snapshot.current);
          }}
        >
          {board}
          <DragOverlay>
            {activeCard && (
              <CardBody
                card={activeCard}
                projectKey={projectKey}
                className="shadow-[var(--shadow-lg)]"
              />
            )}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  );
}

function BoardColumn({
  status,
  cards,
  projectKey,
  projectId,
  query,
  selectedTaskId,
  draggable,
}: {
  status: BoardStatus;
  cards: BoardCard[];
  projectKey: string;
  projectId: string;
  query: string;
  selectedTaskId?: string;
  draggable: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <section
      ref={setNodeRef}
      data-column={status}
      className={`flex min-h-[60vh] flex-col gap-3 border-r border-[var(--color-divider)] p-4 ${
        isOver ? "bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]" : ""
      }`}
    >
      <h3 className="font-heading flex items-center justify-between border-b-2 border-[var(--color-divider)] pb-2 text-[13px] font-extrabold tracking-[0.04em] uppercase">
        {STATUS_LABELS[status]}
        <span className="text-muted text-xs font-normal normal-case">{cards.length}</span>
      </h3>
      <SortableContext items={cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-1 flex-col gap-3">
          {cards.map((card) => (
            <SortableCard
              key={card.id}
              card={card}
              projectKey={projectKey}
              href={`/projects/${projectId}/tasks/${card.id}${query}`}
              selected={card.id === selectedTaskId}
              draggable={draggable}
            />
          ))}
        </ul>
      </SortableContext>
      {cards.length === 0 && (
        <div className="text-muted border-t border-dashed border-[var(--color-divider)] py-2 text-xs">
          Kartı buraya sürükle
        </div>
      )}
    </section>
  );
}

function SortableCard({
  card,
  projectKey,
  href,
  selected,
  draggable,
}: {
  card: BoardCard;
  projectKey: string;
  href: string;
  selected: boolean;
  draggable: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    disabled: !draggable,
  });

  return (
    <li
      ref={setNodeRef}
      data-task-card
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      {...attributes}
      {...listeners}
    >
      <Link href={href} scroll={false} className="block cursor-grab">
        <CardBody
          card={card}
          projectKey={projectKey}
          className={selected ? "shadow-[0_0_0_1px_var(--color-text)]" : ""}
        />
      </Link>
    </li>
  );
}

function CardBody({
  card,
  projectKey,
  className = "",
}: {
  card: BoardCard;
  projectKey: string;
  className?: string;
}) {
  return (
    <article
      style={{ borderLeftColor: PRIORITY_BAR[card.priority] }}
      className={`flex flex-col gap-2 border-l-[3px] bg-[var(--color-surface)] p-3 shadow-[var(--shadow-sm)] ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] tracking-wide text-[var(--color-accent-700)]">
          {projectKey}-{card.number}
        </span>
        {card.priority === "URGENT" && (
          <Badge tone={PRIORITY_TONES.URGENT}>{PRIORITY_LABELS.URGENT}</Badge>
        )}
      </div>
      <p className="font-heading text-sm leading-tight font-extrabold">{card.title}</p>
      {card.tags.length > 0 && (
        <span className="flex gap-1">
          {card.tags.map((tag) => (
            <span
              key={tag.id}
              title={tag.name}
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: tag.color }}
            />
          ))}
        </span>
      )}
      <div className="flex items-center justify-between gap-2">
        {card.assignee ? (
          <span title={card.assignee.name} className="flex shrink-0">
            <Avatar name={card.assignee.name} src={card.assignee.avatar} size={22} variant="soft" />
            <span className="sr-only">{card.assignee.name}</span>
          </span>
        ) : (
          <span />
        )}
        <span
          className={`shrink-0 text-xs ${card.overdue ? "text-[var(--color-accent-700)]" : "text-muted"}`}
        >
          {card.dueLabel ?? ""}
        </span>
      </div>
    </article>
  );
}
