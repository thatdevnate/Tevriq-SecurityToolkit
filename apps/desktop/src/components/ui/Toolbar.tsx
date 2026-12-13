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
        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-subtle"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-8 w-full rounded-(--radius-control) border border-border-strong bg-bg pr-3 pl-8 text-[13px] text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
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

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-(--radius-control) border border-border-strong bg-bg p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          // biome-ignore lint/a11y/useSemanticElements: styled segmented control
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] whitespace-nowrap transition-colors duration-150",
              active ? "bg-surface-hover text-fg" : "text-fg-muted hover:text-fg",
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={cn("tabular-nums", active ? "text-fg-muted" : "text-fg-subtle")}>
                {option.count}
              </span>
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
    <div className="flex items-center gap-2.5">
      {time && <span className="text-[12px] text-fg-subtle tabular-nums">Updated {time}</span>}
      <button
        type="button"
        onClick={onClick}
        disabled={fetching}
        aria-label="Refresh"
        className="grid size-8 place-items-center rounded-(--radius-control) border border-border-strong bg-surface-raised text-fg-muted hover:bg-surface-hover hover:text-fg disabled:opacity-60"
      >
        <RefreshCw aria-hidden className={cn("size-3.5", fetching && "animate-spin")} />
      </button>
    </div>
  );
}
