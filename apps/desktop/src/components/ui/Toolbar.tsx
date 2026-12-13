import { RefreshCw, Search } from "lucide-react";
import { cn } from "@/lib/cn";

interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

export function SearchBox({ value, onChange, placeholder }: SearchBoxProps) {
  return (
    <label className="relative block w-full max-w-xs">
      <span className="sr-only">{placeholder}</span>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-fg-subtle"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-full border border-border-strong bg-black/20 pr-4 pl-10 text-[13.5px] text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
      />
    </label>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}

/** Filter chips. The active chip carries the brand gradient. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = option.value === value;
        return (
          // biome-ignore lint/a11y/useSemanticElements: styled chip radio group
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13.5px] whitespace-nowrap transition-[background-color,border-color,color] duration-150",
              active
                ? "bg-brand border border-transparent text-white shadow-[0_8px_22px_-10px_rgb(255_95_162/0.75)]"
                : "border border-border-strong text-fg-muted hover:border-fg-subtle hover:text-fg",
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <>
                <span aria-hidden className={active ? "text-white/70" : "text-fg-subtle"}>
                  ·
                </span>
                <span className="tabular-nums">{option.count}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface RefreshButtonProps {
  onClick: () => void;
  fetching: boolean;
  updatedAt: number;
}

export function RefreshButton({ onClick, fetching, updatedAt }: RefreshButtonProps) {
  const time = updatedAt
    ? new Date(updatedAt).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;
  return (
    <div className="flex items-center gap-3">
      {time && <span className="text-[12.5px] text-fg-subtle tabular-nums">Updated {time}</span>}
      <button
        type="button"
        onClick={onClick}
        disabled={fetching}
        aria-label="Refresh"
        className="glass grid size-10 place-items-center rounded-full text-fg-muted hover:bg-surface-hover hover:text-fg disabled:opacity-60"
      >
        <RefreshCw aria-hidden className={cn("size-4", fetching && "animate-spin")} />
      </button>
    </div>
  );
}
