"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * "Filtrele" düğmesi + altında açılan panel. Düğmede etkin filtre sayısı yazar; panel
 * dışarı tıklayınca veya Esc ile kapanır. Açık/kapalı durumu yereldir, URL'ye yazılmaz.
 */
export function FilterPopover({ count, children }: { count: number; children: React.ReactNode }) {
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
    <div className="relative" ref={box}>
      <Button
        type="button"
        variant="secondary"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        Filtrele{count > 0 ? ` (${count})` : ""}
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label="Filtreler"
          className="absolute top-full left-0 z-20 mt-1.5 flex w-[270px] max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-lg)]"
        >
          {children}
        </div>
      )}
    </div>
  );
}
