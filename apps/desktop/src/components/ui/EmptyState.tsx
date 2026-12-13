import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="bg-brand mb-5 grid size-14 place-items-center rounded-2xl shadow-[0_12px_30px_-12px_rgb(255_95_162/0.8)]">
        <Icon aria-hidden className="size-6 text-white" strokeWidth={1.75} />
      </div>
      <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-fg">{title}</h3>
      <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-fg-muted">{description}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
