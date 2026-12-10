import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, body, action, className }: EmptyStateProps) {
  return (
    <div className={cn("glass flex flex-col items-center gap-3 rounded-3xl px-6 py-8 text-center", className)}>
      {icon && (
        <div className="grid size-14 place-items-center rounded-2xl bg-emerald/12 text-emerald [&_svg]:size-7" aria-hidden>
          {icon}
        </div>
      )}
      <h3 className="text-lg font-bold">{title}</h3>
      {body && <p className="max-w-xs text-base leading-relaxed text-muted-foreground">{body}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
