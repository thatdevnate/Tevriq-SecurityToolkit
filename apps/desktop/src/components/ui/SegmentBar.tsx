import { cn } from "@/lib/cn";

export interface Segment {
  key: string;
  label: string;
  value: number;
  /** Tailwind background class for the segment. */
  className: string;
}

/**
 * A thin segmented bar: one whole split into parts. 8px tall, rounded ends,
 * 2px gaps between parts, no text on the bar; the figures and legend beside
 * it carry the numbers. Each part has a hover tooltip.
 */
export function SegmentBar({ segments, label }: { segments: Segment[]; label: string }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const visible = segments.filter((s) => s.value > 0);
  const summary = segments.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(", ");

  return (
    <div role="img" aria-label={`${label}: ${summary}`} className="flex h-2 w-full gap-[2px]">
      {total === 0 ? (
        <span className="h-full w-full rounded-full bg-track" />
      ) : (
        visible.map((s) => (
          <span
            key={s.key}
            title={`${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`}
            style={{ flexGrow: s.value, flexBasis: 0 }}
            className={cn("h-full min-w-[3px] rounded-full", s.className)}
          />
        ))
      )}
    </div>
  );
}
