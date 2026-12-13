/** Tevriq's mark: a lime hexagonal aperture with a T on a black tile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--color-ink)" />
      <path
        d="M16 5.5 25.1 10.75v10.5L16 26.5 6.9 21.25v-10.5Z"
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M12.2 13h7.6M16 13v7" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}
