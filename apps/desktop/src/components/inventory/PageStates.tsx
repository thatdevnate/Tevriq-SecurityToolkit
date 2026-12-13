import { ShieldAlert } from "lucide-react";
import { Notice } from "@/components/ui/Notice";
import { Skeleton } from "@/components/ui/Skeleton";
import { useSystemContext } from "@/features/system/hooks";

/** Explains what a standard user cannot see. Hidden when elevated. */
export function PrivilegeNotice({ hidden, noun }: { hidden: number; noun: string }) {
  const { data: context } = useSystemContext();
  if (!context || context.isElevated || hidden === 0) return null;
  return (
    <Notice className="mb-4">
      <span className="inline-flex items-center gap-1.5 font-medium text-fg">
        <ShieldAlert aria-hidden className="size-3.5" />
        Running without administrator rights
      </span>
      <span className="mt-0.5 block">
        {hidden} {noun} belong to protected or system-owned processes that Windows does not let
        standard users inspect. Tevriq deliberately runs without elevation; this is expected.
      </span>
    </Notice>
  );
}

export function TableSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div role="status" className="space-y-3 px-5 py-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

/** Case-insensitive match of `query` against any of the given fields. */
export function matchesQuery(query: string, ...fields: (string | number | null | undefined)[]) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => f != null && String(f).toLowerCase().includes(q));
}
