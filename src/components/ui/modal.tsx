"use client";

import { useEffect } from "react";

/** SPEC.md §5.7 "Yeni görev penceresi": 560px, arka plan %55 siyah, arka plana tıklayınca kapanır. */
export function Modal({
  title,
  onClose,
  children,
  width = 560,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: number;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        style={{ width: `min(${width}px, 100%)` }}
        className="flex max-h-[90vh] flex-col gap-3 overflow-y-auto bg-[var(--color-surface)] p-6 shadow-[var(--shadow-lg)]"
      >
        <div className="font-heading text-xl font-extrabold">{title}</div>
        {children}
      </div>
    </div>
  );
}
