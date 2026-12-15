import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface FeedbackApi {
  toast: (message: string, kind?: ToastKind) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackApi | null>(null);

const TOAST_DURATION_MS = 4500;

const toastStyles: Record<ToastKind, { box: string; icon: React.ReactNode }> = {
  success: { box: "border-emerald-200 bg-emerald-50 text-emerald-900", icon: <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" /> },
  error: { box: "border-rose-200 bg-rose-50 text-rose-900", icon: <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" /> },
  info: { box: "border-slate-200 bg-white text-slate-800", icon: <Info className="h-4 w-4 text-indigo-600 shrink-0" /> },
};

/**
 * Non-blocking replacement for window.alert / window.confirm.
 * Provides toasts and a styled confirmation dialog through useFeedback().
 */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmOptions | null>(null);
  const confirmResolver = useRef<((value: boolean) => void) | null>(null);
  const nextId = useRef(0);

  const dismissToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = nextId.current++;
    setToasts(prev => [...prev, { id, kind, message }]);
    setTimeout(() => dismissToast(id), TOAST_DURATION_MS);
  }, [dismissToast]);

  const confirm = useCallback((options: ConfirmOptions) => {
    // Resolve any dialog still open as cancelled before opening a new one.
    confirmResolver.current?.(false);
    setPendingConfirm(options);
    return new Promise<boolean>(resolve => {
      confirmResolver.current = resolve;
    });
  }, []);

  const closeConfirm = useCallback((result: boolean) => {
    confirmResolver.current?.(result);
    confirmResolver.current = null;
    setPendingConfirm(null);
  }, []);

  useEffect(() => {
    if (!pendingConfirm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeConfirm(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingConfirm, closeConfirm]);

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm" aria-live="polite" role="status">
        {toasts.map(t => (
          <div key={t.id} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg text-xs font-medium animate-fade-in ${toastStyles[t.kind].box}`}>
            {toastStyles[t.kind].icon}
            <p className="flex-1 leading-relaxed">{t.message}</p>
            <button type="button" onClick={() => dismissToast(t.id)} className="opacity-60 hover:opacity-100 cursor-pointer" aria-label="Cerrar aviso">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {pendingConfirm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/40 p-4" onClick={() => closeConfirm(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="feedback-confirm-title"
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 id="feedback-confirm-title" className="font-bold text-sm text-slate-900">{pendingConfirm.title}</h3>
              {pendingConfirm.message && <p className="text-xs text-slate-600 leading-relaxed">{pendingConfirm.message}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer"
              >
                {pendingConfirm.cancelLabel || "Cancelar"}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => closeConfirm(true)}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition cursor-pointer ${pendingConfirm.danger ? "bg-rose-600 hover:bg-rose-700" : "bg-indigo-600 hover:bg-indigo-700"}`}
              >
                {pendingConfirm.confirmLabel || "Aceptar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackApi {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error("useFeedback must be used inside <FeedbackProvider>");
  return ctx;
}
