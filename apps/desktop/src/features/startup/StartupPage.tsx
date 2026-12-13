import { useMemo, useState } from "react";
import { AssessmentPanel, FileActions } from "@/components/inventory/AssessmentPanel";
import { matchesQuery, TableSkeleton } from "@/components/inventory/PageStates";
import { Card } from "@/components/ui/Card";
import { type Column, DataTable } from "@/components/ui/DataTable";
import { CodeBlock, DetailList, DetailSection, Drawer } from "@/components/ui/Drawer";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { SignatureCell, signatureDescription } from "@/components/ui/Signature";
import { VerdictBadge } from "@/components/ui/StatusBadge";
import { InlineSwitch } from "@/components/ui/Switch";
import { RefreshButton, SearchBox, Segmented } from "@/components/ui/Toolbar";
import { useStartupItems } from "@/features/system/hooks";
import type { StartupItem, StartupSource } from "@/lib/bindings";

type SourceFilter = "all" | StartupSource["type"];

const sourceLabels: Record<StartupSource["type"], string> = {
  registry: "Registry",
  startup_folder: "Startup folder",
  service: "Service",
  scheduled_task: "Scheduled task",
};

const verdictRank = { malicious: 4, pua: 3, suspicious: 2, unknown: 1, clean: 0 } as const;

function sourceDetail(source: StartupSource): string {
  switch (source.type) {
    case "registry":
      return `${source.key}  →  ${source.value}`;
    case "startup_folder":
      return source.path;
    case "service":
      return `Service name: ${source.name}`;
    case "scheduled_task":
      return source.path;
  }
}

/** Clean, Microsoft-signed entries are mostly Windows itself; hidden by default to cut noise. */
function isMicrosoft(item: StartupItem) {
  return (
    item.signature.status === "valid" &&
    (item.signature.signer ?? "").toLowerCase().startsWith("microsoft") &&
    item.assessment.verdict === "clean"
  );
}

const columns: Column<StartupItem>[] = [
  {
    id: "name",
    header: "Name",
    className: "max-w-0 w-[34%]",
    sortValue: (i) => i.name,
    cell: (i) => (
      <div className="min-w-0">
        <div className="truncate font-medium">{i.name}</div>
        <div
          className="truncate font-mono text-[11.5px] text-fg-subtle"
          title={i.executable ?? i.command}
        >
          {i.executable ?? i.command}
        </div>
      </div>
    ),
  },
  {
    id: "publisher",
    header: "Publisher",
    className: "max-w-0 w-[22%]",
    sortValue: (i) => i.signature.signer ?? `~${i.signature.status}`,
    cell: (i) =>
      i.fileExists ? (
        <SignatureCell signature={i.signature} />
      ) : (
        <span className="text-fg-subtle">File missing</span>
      ),
  },
  {
    id: "source",
    header: "Type",
    sortValue: (i) => sourceLabels[i.source.type],
    cell: (i) => (
      <span className="text-fg-muted">
        {sourceLabels[i.source.type]}
        {i.scope === "current_user" && <span className="text-fg-subtle"> · you</span>}
      </span>
    ),
  },
  {
    id: "enabled",
    header: "Enabled",
    sortValue: (i) => (i.enabled === false ? 0 : 1),
    cell: (i) =>
      i.enabled === false ? (
        <span className="text-fg-subtle">Disabled</span>
      ) : (
        <span className="text-fg-muted">Yes</span>
      ),
  },
  {
    id: "verdict",
    header: "Status",
    sortValue: (i) => verdictRank[i.assessment.verdict],
    cell: (i) => <VerdictBadge verdict={i.assessment.verdict} />,
  },
];

export function StartupPage() {
  const [source, setSource] = useState<SourceFilter>("all");
  const [hideMicrosoft, setHideMicrosoft] = useState(true);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const startup = useStartupItems();
  const all = startup.data ?? [];

  const visible = useMemo(
    () => all.filter((i) => !(hideMicrosoft && isMicrosoft(i))),
    [all, hideMicrosoft],
  );

  const count = (type: StartupSource["type"]) =>
    visible.filter((i) => i.source.type === type).length;

  const rows = useMemo(
    () =>
      visible.filter(
        (i) =>
          (source === "all" || i.source.type === source) &&
          matchesQuery(query, i.name, i.command, i.executable, i.signature.signer),
      ),
    [visible, source, query],
  );

  const hiddenCount = all.length - visible.length;
  const selected = all.find((i) => i.id === selectedId) ?? null;

  return (
    <>
      <PageHeader
        title="Startup"
        description="Programs and tasks that run automatically when Windows starts or you sign in."
        actions={
          <RefreshButton
            onClick={() => startup.refetch()}
            fetching={startup.isFetching}
            updatedAt={startup.dataUpdatedAt}
          />
        }
      />

      {startup.error && (
        <Notice tone="error" className="mb-4">
          {startup.error.message}
        </Notice>
      )}

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-6 py-4">
          <Segmented
            label="Filter by type"
            value={source}
            onChange={setSource}
            options={[
              { value: "all", label: "All", count: visible.length },
              { value: "registry", label: "Registry", count: count("registry") },
              { value: "startup_folder", label: "Folders", count: count("startup_folder") },
              { value: "scheduled_task", label: "Tasks", count: count("scheduled_task") },
              { value: "service", label: "Services", count: count("service") },
            ]}
          />
          <SearchBox value={query} onChange={setQuery} placeholder="Search name or command" />
          <div className="ml-auto">
            <InlineSwitch
              label={`Hide Microsoft-signed${hideMicrosoft && hiddenCount ? ` (${hiddenCount})` : ""}`}
              checked={hideMicrosoft}
              onCheckedChange={setHideMicrosoft}
            />
          </div>
        </div>
        {startup.isPending ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-[13px] text-fg-muted">
            No startup entries match.
          </p>
        ) : (
          <DataTable
            label="Startup entries"
            rows={rows}
            columns={columns}
            rowKey={(i) => i.id}
            onRowClick={(i) => setSelectedId(i.id)}
            selectedKey={selectedId}
            initialSort={{ id: "verdict", desc: true }}
          />
        )}
      </Card>

      {selected && (
        <Drawer
          title={selected.name}
          subtitle={`${sourceLabels[selected.source.type]} · ${selected.scope === "current_user" ? "Your account" : "All users"}`}
          onClose={() => setSelectedId(null)}
          footer={selected.fileExists ? <FileActions path={selected.executable} /> : undefined}
        >
          <AssessmentPanel assessment={selected.assessment} />
          <DetailSection title="Program">
            <DetailList
              items={[
                [
                  "File",
                  selected.executable && (
                    <span className="selectable font-mono text-[12px]">{selected.executable}</span>
                  ),
                ],
                [
                  "Signature",
                  selected.fileExists ? signatureDescription(selected.signature) : "File not found",
                ],
                [
                  "Enabled",
                  selected.enabled == null ? "Always runs" : selected.enabled ? "Yes" : "Disabled",
                ],
              ]}
            />
          </DetailSection>
          <DetailSection title="Command">
            <CodeBlock>{selected.command}</CodeBlock>
          </DetailSection>
          <DetailSection title="Registered in">
            <CodeBlock>{sourceDetail(selected.source)}</CodeBlock>
          </DetailSection>
          <p className="text-[12px] leading-relaxed text-fg-subtle">
            To turn a startup app off, use Task Manager → Startup apps or Windows Settings. Tevriq
            only reports; it does not change your startup configuration.
          </p>
        </Drawer>
      )}
    </>
  );
}
