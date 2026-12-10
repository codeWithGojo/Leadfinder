"use client";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Kind = "success" | "error" | "info";
export interface ToastAction {
  label: string;
  onClick: () => void;
}
interface T {
  id: number;
  kind: Kind;
  title: string;
  body?: string;
  action?: ToastAction;
}
type Push = (kind: Kind, title: string, body?: string, action?: ToastAction) => void;
const Ctx = createContext<Push>(() => {});

/** Toasts: polite live region, auto-dismiss, optional Undo-style action (kept 7s so it can be reached). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const dismiss = useCallback((id: number) => setItems((x) => x.filter((t) => t.id !== id)), []);
  const push = useCallback<Push>(
    (kind, title, body, action) => {
      const id = Date.now() + Math.random();
      setItems((x) => [...x.slice(-3), { id, kind, title, body, action }]);
      setTimeout(() => dismiss(id), action ? 7000 : 4200);
    },
    [dismiss],
  );
  const icon = { success: <CheckCircle2 className="h-4 w-4 text-success" />, error: <XCircle className="h-4 w-4 text-danger" />, info: <Info className="h-4 w-4 text-info" /> };
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2">
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="glass pointer-events-auto flex items-start gap-3 rounded-2xl bg-elev px-4 py-3"
            >
              <span className="mt-0.5">{icon[t.kind]}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{t.title}</p>
                {t.body && <p className="mt-0.5 text-[13px] text-muted">{t.body}</p>}
              </div>
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    dismiss(t.id);
                  }}
                  className="-my-1 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-brand transition-colors hover:bg-brand/10"
                >
                  {t.action.label}
                </button>
              )}
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="-my-1 -mr-1.5 rounded-lg p-1.5 text-subtle hover:text-fg">
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
