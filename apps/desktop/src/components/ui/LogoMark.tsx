import { useId } from "react";

/** Tevriq's mark: an open hexagonal aperture with a T, in the brand gradient. */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-brand-from)" />
          <stop offset="0.55" stopColor="var(--color-brand-via)" />
          <stop offset="1" stopColor="var(--color-brand-to)" />
        </linearGradient>
      </defs>
      <path
        d="M16 3.5 26.8 9.75v12.5L16 28.5 5.2 22.25V9.75Z"
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 12.5h9M16 12.5v8.5"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
