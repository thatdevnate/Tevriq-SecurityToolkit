import { Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface NoticeProps {
  tone?: "info" | "error";
  children: ReactNode;
  className?: string;
}

/** An inline message for limitations or errors. */
export function Notice({ tone = "info", children, className }: NoticeProps) {
  const Icon = tone === "error" ? TriangleAlert : Info;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-(--radius-card) border px-4 py-3 text-[13px]",
        tone === "error"
          ? "border-danger/30 bg-danger-muted text-fg"
          : "border-border-strong bg-surface-raised text-fg-muted",
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn("mt-0.5 size-4 shrink-0", tone === "error" ? "text-danger" : "text-accent")}
      />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
