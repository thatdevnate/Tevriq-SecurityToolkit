import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  type LucideIcon,
  OctagonAlert,
  TriangleAlert,
} from "lucide-react";
import { cn } from "@/lib/cn";

/** Mirrors `tevriq_core::Verdict`. */
export type Verdict = "clean" | "unknown" | "suspicious" | "pua" | "malicious";

interface VerdictStyle {
  label: string;
  icon: LucideIcon;
  className: string;
}

/**
 * Every verdict has a distinct label and icon so meaning never depends on
 * color alone. "Suspicious" and "Malicious" are deliberately different in
 * wording, icon, and color (ADR 0006).
 */
export const verdictStyles: Record<Verdict, VerdictStyle> = {
  clean: { label: "Trusted", icon: CircleCheck, className: "bg-ok-muted text-ok" },
  unknown: { label: "Unknown", icon: CircleHelp, className: "bg-info-muted text-info" },
  suspicious: {
    label: "Suspicious",
    icon: TriangleAlert,
    className: "bg-warn-muted text-warn",
  },
  pua: { label: "Potentially unwanted", icon: CircleAlert, className: "bg-warn-muted text-warn" },
  malicious: {
    label: "Confirmed threat",
    icon: OctagonAlert,
    className: "bg-danger-muted text-danger",
  },
};

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const style = verdictStyles[verdict];
  const Icon = style.icon;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium",
        style.className,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {style.label}
    </span>
  );
}
