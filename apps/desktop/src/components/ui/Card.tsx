import type { LucideIcon } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("glass rounded-(--radius-card)", className)} {...props} />;
}

export type IconTone = "lime" | "blue" | "amber" | "ink";

const tones: Record<IconTone, string> = {
  lime: "bg-accent text-accent-fg",
  blue: "bg-info text-white",
  amber: "bg-warn text-ink",
  ink: "bg-ink text-white",
};

/** A small rounded square holding an icon, as in the reference card titles. */
export function IconTile({
  icon: Icon,
  tone = "ink",
  size = "sm",
}: {
  icon: LucideIcon;
  tone?: IconTone;
  size?: "sm" | "lg";
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center",
        size === "sm" ? "size-8 rounded-[10px]" : "size-12 rounded-[14px]",
        tones[tone],
      )}
    >
      <Icon aria-hidden strokeWidth={2} className={size === "sm" ? "size-4" : "size-[22px]"} />
    </span>
  );
}

interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
  tone?: IconTone;
}

export function CardHeader({ title, description, action, icon, tone }: CardHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
      <div className="flex min-w-0 items-center gap-3">
        {icon && <IconTile icon={icon} tone={tone} />}
        <div className="min-w-0">
          <h2 className="eyebrow">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-fg-muted">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-6 pb-5", className)} {...props} />;
}
