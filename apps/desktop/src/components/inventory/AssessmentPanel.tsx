import { Check, Copy, FolderOpen } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { VerdictBadge } from "@/components/ui/StatusBadge";
import { useRevealInExplorer } from "@/features/system/hooks";
import type { Assessment } from "@/lib/bindings";

const confidenceLabel = {
  low: "Low confidence",
  medium: "Medium confidence",
  high: "High confidence",
} as const;

/** The verdict, confidence, and every reason behind it. */
export function AssessmentPanel({ assessment }: { assessment: Assessment }) {
  return (
    <div className="rounded-(--radius-card) border border-border bg-bg/40 p-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <VerdictBadge verdict={assessment.verdict} />
        <span className="text-[12px] text-fg-subtle">{confidenceLabel[assessment.confidence]}</span>
      </div>
      <ul className="mt-3 space-y-2.5">
        {assessment.reasons.map((reason) => (
          <li key={reason.label}>
            <div className="text-[13px] font-medium">{reason.label}</div>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">{reason.detail}</p>
          </li>
        ))}
      </ul>
      {assessment.verdict === "suspicious" && (
        <p className="mt-3 border-t border-border pt-3 text-[12px] leading-relaxed text-fg-subtle">
          Suspicious means worth a closer look, not confirmed malware. Tevriq never removes or stops
          anything on its own.
        </p>
      )}
    </div>
  );
}

/** "Show in Explorer" and "Copy path" actions for a file. */
export function FileActions({ path }: { path: string | null | undefined }) {
  const reveal = useRevealInExplorer();
  const [copied, setCopied] = useState(false);
  if (!path) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(path);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <Button size="sm" onClick={() => reveal.mutate(path)} disabled={reveal.isPending}>
        <FolderOpen aria-hidden className="size-3.5" />
        Show in Explorer
      </Button>
      <Button size="sm" variant="ghost" onClick={copy}>
        {copied ? (
          <Check aria-hidden className="size-3.5 text-ok-text" />
        ) : (
          <Copy aria-hidden className="size-3.5" />
        )}
        {copied ? "Copied" : "Copy path"}
      </Button>
      {reveal.error && (
        <p role="alert" className="w-full text-[12px] text-danger-text">
          {reveal.error.message}
        </p>
      )}
    </>
  );
}
