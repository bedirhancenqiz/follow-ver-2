"use client";

import { useEffect, useRef, useState } from "react";

export type DropdownItem = {
  label: string;
  onSelect: () => void;
  danger?: boolean;
};

/** Eylemler menüsü: düğmeye tıklayınca açılır, dışarı tıklayınca/Esc ile kapanır. */
export function Dropdown({
  trigger,
  items,
  align = "left",
}: {
  trigger: React.ReactNode;
  items: DropdownItem[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative inline-block" ref={box}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {trigger}
      </button>
      {open && (
        <div
          className={`absolute top-full z-20 mt-1 min-w-[160px] border border-[var(--color-divider)] bg-[var(--color-bg)] py-1 shadow-[var(--shadow-lg)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={`block w-full px-3 py-2 text-left text-sm hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)] ${
                item.danger ? "text-[var(--color-accent)]" : ""
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
