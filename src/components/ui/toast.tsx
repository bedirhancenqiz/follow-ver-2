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
            className={`toast-in flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold shadow-[var(--shadow-md)] ${
              toast.kind === "error"
                ? "border-[var(--color-error-border)] bg-[var(--color-error-bg)] text-[var(--color-error-text)]"
                : "border-[var(--color-success-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
            }`}
          >
            <span
              aria-hidden
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs text-white ${
                toast.kind === "error"
                  ? "bg-[var(--color-error-solid)]"
                  : "bg-[var(--color-success-solid)]"
              }`}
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
