import { ArrowDown, ArrowUp } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { useSettings } from "@/features/settings/hooks";
import { cn } from "@/lib/cn";

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Value used for sorting. Omit to make the column unsortable. */
  sortValue?: (row: T) => string | number;
  align?: "left" | "right";
  className?: string;
}

interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  selectedKey?: string | null;
  initialSort?: { id: string; desc?: boolean };
  /** Accessible label for the table. */
  label: string;
}

/**
 * A dense, sortable data table with keyboard-accessible rows.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  selectedKey,
  initialSort,
  label,
}: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort ?? null);
  const { data: settings } = useSettings();
  const compact = settings?.appearance.compactTables ?? false;

  const sorted = useMemo(() => {
    const column = columns.find((c) => c.id === sort?.id);
    if (!column?.sortValue) return rows;
    const value = column.sortValue;
    const direction = sort?.desc ? -1 : 1;
    return [...rows].sort((a, b) => {
      const av = value(a);
      const bv = value(b);
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * direction;
      return String(av).localeCompare(String(bv), undefined, { sensitivity: "base" }) * direction;
    });
  }, [rows, columns, sort]);

  const toggleSort = (id: string) =>
    setSort((current) =>
      current?.id === id ? { id, desc: !current.desc } : { id, desc: id !== "name" },
    );

  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="w-full border-collapse text-[13px]">
        <thead className="sticky top-0 z-10 bg-surface">
          <tr className="border-b border-border">
            {columns.map((column) => {
              const active = sort?.id === column.id;
              const SortIcon = sort?.desc ? ArrowDown : ArrowUp;
              return (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={active ? (sort?.desc ? "descending" : "ascending") : undefined}
                  className={cn(
                    "h-9 px-3 text-[11.5px] font-medium whitespace-nowrap text-fg-subtle first:pl-5 last:pr-5",
                    column.align === "right" ? "text-right" : "text-left",
                    column.className,
                  )}
                >
                  {column.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.id)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded hover:text-fg",
                        active && "text-fg-muted",
                      )}
                    >
                      {column.header}
                      {active && <SortIcon aria-hidden className="size-3" />}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const key = rowKey(row);
            const selected = key === selectedKey;
            return (
              <tr
                key={key}
                tabIndex={onRowClick ? 0 : undefined}
                aria-selected={onRowClick ? selected : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
                className={cn(
                  "border-b border-border/60 transition-colors duration-100 last:border-0",
                  onRowClick &&
                    "cursor-pointer hover:bg-surface-hover/60 focus-visible:outline-offset-[-2px]",
                  selected && "bg-surface-hover",
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cn(
                      "px-3 first:pl-5 last:pr-5",
                      compact ? "py-1.5" : "py-2.5",
                      column.align === "right" && "text-right tabular-nums",
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
