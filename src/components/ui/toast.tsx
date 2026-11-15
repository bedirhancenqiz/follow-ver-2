"use client";

import { createContext, useCallback, useContext, useState } from "react";

type Toast = { id: number; message: string; kind: "success" | "error" };
type ToastContextValue = { show: (message: string, kind?: Toast["kind"]) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

/** Uygulama kabuğuna bir kez eklenir (bkz. AppShell); her yerden useToast() ile çağrılır. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((message: string, kind: Toast["kind"] = "success") => {
    const id = Date.now();
    setToasts((current) => [...current, { id, message, kind }]);
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div className="fixed right-4 bottom-4 z-[60] flex flex-col items-end gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`toast-in flex max-w-sm items-center gap-2.5 border border-l-[3px] px-4 py-2.5 text-sm font-semibold shadow-[var(--shadow-md)] ${
              toast.kind === "error"
                ? "border-[var(--color-accent)] bg-[var(--color-accent-100)] text-[var(--color-accent-700)]"
                : "border-[var(--color-divider)] border-l-[var(--color-accent)] bg-[var(--color-bg)]"
            }`}
          >
            <span
              aria-hidden
              className="flex h-5 w-5 shrink-0 items-center justify-center bg-[var(--color-accent)] text-xs text-[var(--color-bg)]"
            >
              {toast.kind === "error" ? "!" : "✓"}
            </span>
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast() ToastProvider icinde kullanilmali");
  return ctx;
}
