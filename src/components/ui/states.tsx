import type { ReactNode } from "react";
import { AlertTriangle, PlugZap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export function EmptyState({ icon, title, body, action, className }: { icon: ReactNode; title: string; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-line bg-white/[0.03] text-muted [&_svg]:h-5 [&_svg]:w-5">{icon}</div>
      <p className="text-[15px] font-medium">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }: { error: Error; onRetry?: () => void; className?: string }) {
  const pending = error.name === "ContractPendingError";
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className={cn("mb-4 grid h-12 w-12 place-items-center rounded-2xl border", pending ? "border-info/25 bg-info/10 text-info" : "border-danger/25 bg-danger/10 text-danger")}>
        {pending ? <PlugZap className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
      </div>
      <p className="text-[15px] font-medium">{pending ? "Backend not connected" : "Something went wrong"}</p>
      <p className="mt-1 max-w-md text-sm text-muted">{error.message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
