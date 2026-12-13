import { Globe, Home, Laptop, Radio } from "lucide-react";
import { useMemo, useState } from "react";
import { AssessmentPanel } from "@/components/inventory/AssessmentPanel";
import { matchesQuery, TableSkeleton } from "@/components/inventory/PageStates";
import { Card } from "@/components/ui/Card";
import { type Column, DataTable } from "@/components/ui/DataTable";
import { DetailList, DetailSection, Drawer } from "@/components/ui/Drawer";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { VerdictBadge } from "@/components/ui/StatusBadge";
import { InlineSwitch } from "@/components/ui/Switch";
import { RefreshButton, SearchBox, Segmented } from "@/components/ui/Toolbar";
import { useConnections, useProcesses } from "@/features/system/hooks";
import type { AddressScope, ConnectionInfo, TcpState } from "@/lib/bindings";
import { formatEndpoint } from "@/lib/format";

type Filter = "all" | "established" | "listening" | "internet";

const scopeInfo: Record<AddressScope, { label: string; icon: typeof Globe }> = {
  public: { label: "Internet", icon: Globe },
  private: { label: "Local network", icon: Home },
  loopback: { label: "This PC", icon: Laptop },
  unspecified: { label: "Any", icon: Radio },
};

const stateLabel: Partial<Record<TcpState, string>> = {
  listen: "Listening",
  established: "Connected",
  time_wait: "Closing",
  close_wait: "Closing",
  syn_sent: "Connecting",
  syn_received: "Connecting",
};

function connectionKey(c: ConnectionInfo) {
  return `${c.protocol}-${c.localAddress}-${c.localPort}-${c.remoteAddress ?? ""}-${c.remotePort ?? ""}-${c.pid}`;
}

function isListening(c: ConnectionInfo) {
  return c.state === "listen" || c.protocol === "udp";
}

function exposure(c: ConnectionInfo): string | null {
  if (!isListening(c)) return null;
  if (c.localAddress === "0.0.0.0" || c.localAddress === "::") return "All network interfaces";
  if (c.localAddress === "127.0.0.1" || c.localAddress === "::1") return "This PC only";
  return c.localAddress;
}

const columns: Column<ConnectionInfo>[] = [
  {
    id: "name",
    header: "Process",
    className: "max-w-0 w-[20%]",
    sortValue: (c) => c.processName ?? "",
    cell: (c) => (
      <div className="min-w-0">
        <div className="truncate font-medium">{c.processName ?? "Unknown process"}</div>
        <div className="text-[11.5px] text-fg-subtle tabular-nums">PID {c.pid}</div>
      </div>
    ),
  },
  {
    id: "protocol",
    header: "Proto",
    sortValue: (c) => `${c.protocol}${c.ipVersion}`,
    cell: (c) => (
      <span className="text-fg-muted uppercase">
        {c.protocol}
        <span className="text-fg-subtle">{c.ipVersion === 6 ? "6" : ""}</span>
      </span>
    ),
  },
  {
    id: "local",
    header: "Local",
    className: "max-w-0 w-[19%]",
    sortValue: (c) => c.localPort,
    cell: (c) => (
      <span className="selectable block truncate font-mono text-[12px]">
        {formatEndpoint(c.localAddress, c.localPort)}
      </span>
    ),
  },
  {
    id: "remote",
    header: "Remote",
    className: "max-w-0 w-[19%]",
    sortValue: (c) => c.remoteAddress ?? "",
    cell: (c) =>
      c.remoteAddress ? (
        <span className="selectable block truncate font-mono text-[12px]">
          {formatEndpoint(c.remoteAddress, c.remotePort)}
        </span>
      ) : (
        <span className="text-fg-subtle">—</span>
      ),
  },
  {
    id: "scope",
    header: "Reaches",
    sortValue: (c) => c.remoteScope ?? "",
    cell: (c) => {
      if (!c.remoteScope || isListening(c)) return <span className="text-fg-subtle">—</span>;
      const info = scopeInfo[c.remoteScope];
      return (
        <span className="inline-flex items-center gap-1.5 text-fg-muted">
          <info.icon aria-hidden className="size-3.5" />
          {info.label}
        </span>
      );
    },
  },
  {
    id: "state",
    header: "State",
    sortValue: (c) => c.state ?? "udp",
    cell: (c) => (
      <span className="text-fg-muted">
        {c.protocol === "udp" ? "Open" : (stateLabel[c.state ?? "unknown"] ?? c.state)}
      </span>
    ),
  },
  {
    id: "verdict",
    header: "Process status",
    sortValue: (c) => c.processVerdict ?? "",
    cell: (c) => (c.processVerdict ? <VerdictBadge verdict={c.processVerdict} /> : null),
  },
];

export function NetworkPage() {
  const [live, setLive] = useState(true);
  const [filter, setFilter] = useState<Filter>("established");
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const connections = useConnections(live);
  const processes = useProcesses(false);
  const all = connections.data ?? [];

  const counts = useMemo(
    () => ({
      all: all.length,
      established: all.filter((c) => c.state === "established").length,
      listening: all.filter(isListening).length,
      internet: all.filter((c) => c.state === "established" && c.remoteScope === "public").length,
    }),
    [all],
  );

  const rows = useMemo(
    () =>
      all.filter((c) => {
        if (filter === "established" && c.state !== "established") return false;
        if (filter === "listening" && !isListening(c)) return false;
        if (filter === "internet" && !(c.state === "established" && c.remoteScope === "public"))
          return false;
        return matchesQuery(
          query,
          c.processName,
          c.pid,
          c.localPort,
          c.remoteAddress,
          c.remotePort,
        );
      }),
    [all, filter, query],
  );

  const selected = all.find((c) => connectionKey(c) === selectedKey) ?? null;
  const owner = selected ? processes.data?.find((p) => p.pid === selected.pid) : undefined;

  return (
    <>
      <PageHeader
        title="Network"
        description="Active connections and listening ports, mapped to the program that owns them."
        actions={
          <RefreshButton
            onClick={() => connections.refetch()}
            fetching={connections.isFetching}
            updatedAt={connections.dataUpdatedAt}
          />
        }
      />

      {connections.error && (
        <Notice tone="error" className="mb-4">
          {connections.error.message}
        </Notice>
      )}

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-6 py-4">
          <Segmented
            label="Filter connections"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "established", label: "Connected", count: counts.established },
              { value: "internet", label: "To the internet", count: counts.internet },
              { value: "listening", label: "Listening", count: counts.listening },
              { value: "all", label: "All", count: counts.all },
            ]}
          />
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Search process, address, port"
          />
          <div className="ml-auto">
            <InlineSwitch label="Live updates" checked={live} onCheckedChange={setLive} />
          </div>
        </div>
        {connections.isPending ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-[13px] text-fg-muted">No connections match.</p>
        ) : (
          <DataTable
            label="Network connections"
            rows={rows}
            columns={columns}
            rowKey={connectionKey}
            onRowClick={(c) => setSelectedKey(connectionKey(c))}
            selectedKey={selectedKey}
            initialSort={{ id: "name" }}
          />
        )}
      </Card>

      {selected && (
        <Drawer
          title={selected.processName ?? "Unknown process"}
          subtitle={`PID ${selected.pid} · ${selected.protocol.toUpperCase()}${selected.ipVersion === 6 ? " over IPv6" : ""}`}
          onClose={() => setSelectedKey(null)}
        >
          <DetailSection title="Connection">
            <DetailList
              items={[
                [
                  "Local",
                  <span key="l" className="selectable font-mono text-[12px]">
                    {formatEndpoint(selected.localAddress, selected.localPort)}
                  </span>,
                ],
                [
                  "Remote",
                  selected.remoteAddress && (
                    <span className="selectable font-mono text-[12px]">
                      {formatEndpoint(selected.remoteAddress, selected.remotePort)}
                    </span>
                  ),
                ],
                [
                  "Reaches",
                  selected.remoteScope && !isListening(selected)
                    ? scopeInfo[selected.remoteScope].label
                    : null,
                ],
                ["Accepts from", exposure(selected)],
                [
                  "State",
                  selected.protocol === "udp"
                    ? "Open (UDP has no connection state)"
                    : (stateLabel[selected.state ?? "unknown"] ?? selected.state),
                ],
              ]}
            />
          </DetailSection>
          <DetailSection title="Owning process">
            {owner ? (
              <>
                <p
                  className="mb-3 truncate font-mono text-[12px] text-fg-muted"
                  title={owner.path ?? undefined}
                >
                  {owner.path ?? "Path not available"}
                </p>
                <AssessmentPanel assessment={owner.assessment} />
              </>
            ) : (
              <p className="text-[13px] text-fg-muted">
                Details for this process are on the Processes page.
              </p>
            )}
          </DetailSection>
        </Drawer>
      )}
    </>
  );
}
