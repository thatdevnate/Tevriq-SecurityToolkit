import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

interface DrawerProps {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * A right-hand detail panel. Closes with Escape and moves focus into itself
 * when opened so keyboard users land on the content.
 */
export function Drawer({ title, subtitle, onClose, children, footer }: DrawerProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label="Details"
      className="fixed inset-y-3 right-3 z-30 flex w-[460px] max-w-[calc(100%-1.5rem)] animate-fade-in flex-col rounded-(--radius-panel) border border-border-strong bg-panel/90 shadow-2xl shadow-black/50 backdrop-blur-2xl outline-none"
    >
      <div className="flex items-start gap-3 border-b border-border px-6 py-5">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-semibold tracking-[-0.01em]">{title}</h2>
          {subtitle && <div className="mt-0.5 text-[12.5px] text-fg-muted">{subtitle}</div>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="grid size-8 place-items-center rounded-full text-fg-muted hover:bg-surface-hover hover:text-fg"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">{children}</div>
      {footer && (
        <div className="flex flex-wrap gap-2 border-t border-border px-6 py-4">{footer}</div>
      )}
    </aside>
  );
}

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="eyebrow mb-2.5">{title}</h3>
      {children}
    </section>
  );
}

export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[120px_1fr] gap-x-4 gap-y-2 text-[13px]">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-fg-muted">{label}</dt>
          <dd className="min-w-0 break-words">
            {value ?? <span className="text-fg-subtle">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="max-h-40 overflow-auto rounded-(--radius-control) border border-border bg-black/25 px-3.5 py-2.5 font-mono text-[12px] leading-relaxed break-all whitespace-pre-wrap text-fg-muted">
      {children}
    </pre>
  );
}
