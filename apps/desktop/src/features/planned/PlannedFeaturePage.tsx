import { Check } from "lucide-react";
import type { NavItem } from "@/app/navigation";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

/**
 * Placeholder for modules that have not shipped yet. It describes exactly
 * what is coming and when, rather than showing mock data.
 */
export function PlannedFeaturePage({ item }: { item: NavItem }) {
  return (
    <>
      <PageHeader title={item.label} description={item.description} />
      <Card>
        <EmptyState
          icon={item.icon}
          title={`${item.label} arrives in ${item.plannedFor}`}
          description="This module is on the roadmap. Here's what it will do:"
        >
          <ul className="space-y-2 text-left">
            {item.planned?.map((line) => (
              <li key={line} className="flex items-start gap-2.5 text-[13.5px] text-fg-muted">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-ok-text" />
                {line}
              </li>
            ))}
          </ul>
        </EmptyState>
      </Card>
    </>
  );
}
