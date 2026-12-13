import { useId } from "react";

interface GaugeProps {
  /** 0..1 share that is filled. */
  value: number;
  /** Large figure in the center, e.g. "80%". */
  figure: string;
  /** Small uppercase caption under the figure. */
  caption: string;
  /** Full sentence for screen readers. */
  label: string;
}

const CX = 120;
const CY = 118;
const R = 92;
const SWEEP = 240; // degrees, open at the bottom
const START = 90 + (360 - SWEEP) / 2; // screen angle (0 = right, 90 = down)

function point(angle: number) {
  const rad = (angle * Math.PI) / 180;
  return { x: CX + R * Math.cos(rad), y: CY + R * Math.sin(rad) };
}

const start = point(START);
const end = point(START + SWEEP);
const ARC = `M ${start.x} ${start.y} A ${R} ${R} 0 1 1 ${end.x} ${end.y}`;

/**
 * A meter drawn as an open arc: the brand-gradient fill is the share, the
 * hatched track is the remainder. The value is also stated as text, so the
 * graphic is never the only way to read it.
 */
export function Gauge({ value, figure, caption, label }: GaugeProps) {
  const id = useId();
  const share = Math.min(1, Math.max(0, value));
  const filled = share * 100;

  return (
    <figure className="relative mx-auto w-full max-w-[300px]" role="img" aria-label={label}>
      <svg viewBox="0 0 240 200" className="w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--color-brand-from)" />
            <stop offset="0.55" stopColor="var(--color-brand-via)" />
            <stop offset="1" stopColor="var(--color-brand-to)" />
          </linearGradient>
          <pattern
            id={`${id}-hatch`}
            width="9"
            height="9"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-45)"
          >
            <rect width="9" height="9" fill="rgb(255 255 255 / 0.05)" />
            <rect width="4" height="9" fill="rgb(255 255 255 / 0.16)" />
          </pattern>
          <filter id={`${id}-glow`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>

        <path d={ARC} fill="none" stroke={`url(#${id}-hatch)`} strokeWidth="28" />
        {filled > 0 && (
          <>
            {/* Soft glow under the filled arc. */}
            <path
              d={ARC}
              pathLength={100}
              fill="none"
              stroke={`url(#${id}-fill)`}
              strokeWidth="22"
              strokeDasharray={`${filled} 100`}
              opacity="0.45"
              filter={`url(#${id}-glow)`}
            />
            <path
              d={ARC}
              pathLength={100}
              fill="none"
              stroke={`url(#${id}-fill)`}
              strokeWidth="28"
              strokeLinecap="round"
              strokeDasharray={`${filled} 100`}
              className="[animation:gauge-in_900ms_var(--ease-out)_both]"
              style={{ ["--gauge-from" as string]: `${filled}` }}
            />
          </>
        )}
      </svg>
      <figcaption className="absolute inset-x-0 top-[44%] text-center">
        <div className="text-[52px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
          {figure}
        </div>
        <div className="eyebrow mt-2.5">{caption}</div>
      </figcaption>
    </figure>
  );
}
