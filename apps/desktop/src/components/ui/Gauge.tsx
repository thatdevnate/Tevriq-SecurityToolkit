import { useId } from "react";

interface GaugeProps {
  /** 0..1 share that is filled. */
  value: number;
  /** Large figure in the center, e.g. "83%". */
  figure: string;
  /** Small caption beside the figure, e.g. "verified". */
  caption: string;
  /** Full sentence for screen readers. */
  label: string;
}

const CX = 100;
const CY = 100;
const R = 84;
const SWEEP = 270; // degrees, open at the bottom
const START = 90 + (360 - SWEEP) / 2; // screen angle (0 = right, 90 = down)

function point(angle: number) {
  const rad = (angle * Math.PI) / 180;
  return { x: CX + R * Math.cos(rad), y: CY + R * Math.sin(rad) };
}

const start = point(START);
const end = point(START + SWEEP);
const ARC = `M ${start.x} ${start.y} A ${R} ${R} 0 1 1 ${end.x} ${end.y}`;

/**
 * A meter drawn as a thin open arc. The track is a lighter step of the fill's
 * hue so the whole ring reads as one measure; the value is also printed, so
 * the graphic is never the only way to read it.
 */
export function Gauge({ value, figure, caption, label }: GaugeProps) {
  const id = useId();
  const filled = Math.min(1, Math.max(0, value)) * 100;

  return (
    <figure className="relative mx-auto w-full max-w-[200px]" role="img" aria-label={label}>
      <svg viewBox="0 0 200 200" className="w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="var(--color-ok)" />
            <stop offset="1" stopColor="var(--color-accent)" />
          </linearGradient>
        </defs>
        <path
          d={ARC}
          fill="none"
          stroke="var(--color-accent-muted)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        {filled > 0 && (
          <path
            d={ARC}
            pathLength={100}
            fill="none"
            stroke={`url(#${id}-fill)`}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${filled} 100`}
            className="[animation:gauge-in_900ms_var(--ease-out)_both]"
            style={{ ["--gauge-from" as string]: `${filled}` }}
          />
        )}
      </svg>
      <figcaption className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[46px] leading-none font-light tracking-[-0.04em] tabular-nums">
          {figure}
        </span>
        <span className="mt-1.5 text-[12px] text-fg-subtle">{caption}</span>
      </figcaption>
    </figure>
  );
}
