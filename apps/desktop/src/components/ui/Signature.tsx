import { BadgeCheck, BadgeX, CircleDashed, FileQuestion } from "lucide-react";
import type { SignatureInfo } from "@/lib/bindings";
import { cn } from "@/lib/cn";

const styles = {
  valid: { icon: BadgeCheck, className: "text-ok-text", label: "Signed" },
  invalid: { icon: BadgeX, className: "text-danger-text", label: "Invalid signature" },
  unsigned: { icon: CircleDashed, className: "text-warn-text", label: "Not signed" },
  unavailable: { icon: FileQuestion, className: "text-fg-subtle", label: "Not inspected" },
} as const;

/** Compact publisher cell: icon plus signer name or status. */
export function SignatureCell({ signature }: { signature: SignatureInfo }) {
  const style = styles[signature.status];
  const Icon = style.icon;
  const text = signature.status === "valid" ? (signature.signer ?? style.label) : style.label;
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1.5" title={text}>
      <Icon aria-hidden className={cn("size-3.5 shrink-0", style.className)} />
      <span className={cn("truncate", signature.status !== "valid" && "text-fg-muted")}>
        {text}
      </span>
    </span>
  );
}

export function signatureDescription(signature: SignatureInfo): string {
  const kind =
    signature.kind === "catalog"
      ? " (Windows security catalog)"
      : signature.kind === "embedded"
        ? " (embedded)"
        : "";
  switch (signature.status) {
    case "valid":
      return `Signed by ${signature.signer ?? "a trusted publisher"}${kind}`;
    case "invalid":
      return `Signature present but not trusted${kind}`;
    case "unsigned":
      return "No digital signature";
    case "unavailable":
      return "Could not be inspected";
  }
}
