import { ArrowUpRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Skeleton } from "./Skeleton";

interface StatTileProps {
  label: string;
  value: number | undefined;
  detail: ReactNode;
  icon: LucideIcon;
  to: string;
}

/** A headline number that links to the page with the details. */
export function StatTile({ label, value, detail, icon: Icon, to }: StatTileProps) {
  return (
    <Link
      to={to}
      className="glass group flex flex-col rounded-(--radius-card) px-6 py-5 transition-colors duration-150 hover:bg-surface-raised"
    >
      <div className="flex items-center justify-between">
        <span className="eyebrow">{label}</span>
        <Icon aria-hidden strokeWidth={1.75} className="size-4 text-fg-subtle" />
      </div>
      <div className="mt-4 text-[38px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
        {value === undefined ? <Skeleton className="h-9 w-20" /> : value.toLocaleString()}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-[13px] text-fg-muted">
        <span className="min-w-0 truncate">{detail}</span>
        <ArrowUpRight
          aria-hidden
          className="size-4 shrink-0 text-fg-subtle transition-colors group-hover:text-fg"
        />
      </div>
    </Link>
  );
}
