import { useMemo, useState } from "react";
import { AssessmentPanel, FileActions } from "@/components/inventory/AssessmentPanel";
import { matchesQuery, PrivilegeNotice, TableSkeleton } from "@/components/inventory/PageStates";
import { Card } from "@/components/ui/Card";
import { type Column, DataTable } from "@/components/ui/DataTable";
import { CodeBlock, DetailList, DetailSection, Drawer } from "@/components/ui/Drawer";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { SignatureCell, signatureDescription } from "@/components/ui/Signature";
import { VerdictBadge } from "@/components/ui/StatusBadge";
import { InlineSwitch } from "@/components/ui/Switch";
import { RefreshButton, SearchBox, Segmented } from "@/components/ui/Toolbar";
import { useProcesses } from "@/features/system/hooks";
import type { ProcessInfo } from "@/lib/bindings";
import { formatKib, formatPercent, formatRelative } from "@/lib/format";

type Filter = "all" | "attention" | "unverified";

const verdictRank = { malicious: 4, pua: 3, suspicious: 2, unknown: 1, clean: 0 } as const;

/** Windows would not let a standard user read this process, so CPU and
 * memory figures are unavailable rather than zero. */
const unreadable = (p: ProcessInfo) => p.path == null && p.signature.status === "unavailable";
const Dash = () => <span className="text-fg-subtle">—</span>;

const columns: Column<ProcessInfo>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (p) => p.name,
    className: "max-w-0 w-[38%]",
    cell: (p) => (
      <div className="min-w-0">
        <div className="truncate font-medium">{p.name}</div>
        <div
          className="truncate font-mono text-[11.5px] text-fg-subtle"
          title={p.path ?? undefined}
        >
          {p.path ?? "Path not available"}
        </div>
      </div>
    ),
  },
  { id: "pid", header: "PID", align: "right", sortValue: (p) => p.pid, cell: (p) => p.pid },
  {
    id: "publisher",
    header: "Publisher",
    className: "max-w-0 w-[24%]",
    sortValue: (p) => p.signature.signer ?? `~${p.signature.status}`,
    cell: (p) => <SignatureCell signature={p.signature} />,
  },
  {
    id: "cpu",
    header: "CPU",
    align: "right",
    sortValue: (p) => p.cpuPercent,
    cell: (p) => (unreadable(p) ? <Dash /> : formatPercent(p.cpuPercent)),
  },
  {
    id: "memory",
    header: "Memory",
    align: "right",
    sortValue: (p) => p.memoryKib,
    cell: (p) => (unreadable(p) ? <Dash /> : formatKib(p.memoryKib)),
  },
  {
    id: "verdict",
    header: "Status",
    sortValue: (p) => verdictRank[p.assessment.verdict],
    cell: (p) => <VerdictBadge verdict={p.assessment.verdict} />,
  },
];

export function ProcessesPage() {
  const [live, setLive] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedPid, setSelectedPid] = useState<number | null>(null);
  const processes = useProcesses(live);
  const all = processes.data ?? [];

  const counts = useMemo(
    () => ({
      all: all.length,
      attention: all.filter(
        (p) => p.assessment.verdict !== "clean" && p.assessment.verdict !== "unknown",
      ).length,
      unverified: all.filter((p) => p.signature.status === "unavailable").length,
    }),
    [all],
  );

  const rows = useMemo(
    () =>
      all.filter((p) => {
        if (
          filter === "attention" &&
          (p.assessment.verdict === "clean" || p.assessment.verdict === "unknown")
        )
          return false;
        if (filter === "unverified" && p.signature.status !== "unavailable") return false;
        return matchesQuery(query, p.name, p.pid, p.path, p.signature.signer, p.user);
      }),
    [all, filter, query],
  );

  const selected = all.find((p) => p.pid === selectedPid) ?? null;
  const parent = selected?.parentPid != null ? all.find((p) => p.pid === selected.parentPid) : null;

  return (
    <>
      <PageHeader
        title="Processes"
        description="Every running program, who signed it, and where it was launched from."
        actions={
          <RefreshButton
            onClick={() => processes.refetch()}
            fetching={processes.isFetching}
            updatedAt={processes.dataUpdatedAt}
          />
        }
      />

      {processes.error && (
        <Notice tone="error" className="mb-4">
          {processes.error.message}
        </Notice>
      )}
      <PrivilegeNotice hidden={counts.unverified} noun="processes" />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-6 py-4">
          <Segmented
            label="Filter processes"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: counts.all },
              { value: "attention", label: "Needs attention", count: counts.attention },
              { value: "unverified", label: "Not inspected", count: counts.unverified },
            ]}
          />
          <SearchBox value={query} onChange={setQuery} placeholder="Search name, path, publisher" />
          <div className="ml-auto">
            <InlineSwitch label="Live updates" checked={live} onCheckedChange={setLive} />
          </div>
        </div>
        {processes.isPending ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-[13px] text-fg-muted">
            {filter === "attention"
              ? "Nothing needs your attention right now."
              : "No processes match your search."}
          </p>
        ) : (
          <DataTable
            label="Running processes"
            rows={rows}
            columns={columns}
            rowKey={(p) => String(p.pid)}
            onRowClick={(p) => setSelectedPid(p.pid)}
            selectedKey={selectedPid != null ? String(selectedPid) : null}
            initialSort={{ id: "cpu", desc: true }}
          />
        )}
      </Card>

      {selected && (
        <Drawer
          title={selected.name}
          subtitle={`PID ${selected.pid}${selected.user ? ` · ${selected.user}` : ""}`}
          onClose={() => setSelectedPid(null)}
          footer={<FileActions path={selected.path} />}
        >
          <AssessmentPanel assessment={selected.assessment} />
          <DetailSection title="Program">
            <DetailList
              items={[
                [
                  "Location",
                  selected.path && (
                    <span className="selectable font-mono text-[12px]">{selected.path}</span>
                  ),
                ],
                ["Signature", signatureDescription(selected.signature)],
                ["Started", formatRelative(selected.startedAt)],
                [
                  "Parent",
                  parent
                    ? `${parent.name} (${parent.pid})`
                    : selected.parentPid != null
                      ? `PID ${selected.parentPid} (exited)`
                      : null,
                ],
                [
                  "CPU",
                  unreadable(selected)
                    ? "Not available without administrator rights"
                    : formatPercent(selected.cpuPercent),
                ],
                [
                  "Memory",
                  unreadable(selected)
                    ? "Not available without administrator rights"
                    : formatKib(selected.memoryKib),
                ],
              ]}
            />
          </DetailSection>
          {selected.commandLine && (
            <DetailSection title="Command line">
              <CodeBlock>{selected.commandLine}</CodeBlock>
            </DetailSection>
          )}
        </Drawer>
      )}
    </>
  );
}
