import {
  ChevronRight,
  CircleCheck,
  Cpu,
  Globe,
  type LucideIcon,
  Network,
  Power,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { navigation } from "@/app/navigation";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Gauge } from "@/components/ui/Gauge";
import { PageHeader } from "@/components/ui/PageHeader";
import { type Segment, SegmentBar } from "@/components/ui/SegmentBar";
import { Skeleton } from "@/components/ui/Skeleton";
import { VerdictBadge } from "@/components/ui/StatusBadge";
import { useConnections, useProcesses, useStartupItems } from "@/features/system/hooks";
import type { Verdict } from "@/lib/bindings";

const rank: Record<Verdict, number> = { malicious: 4, pua: 3, suspicious: 2, unknown: 1, clean: 0 };
const needsAttention = (v: Verdict) => rank[v] >= rank.suspicious;

/** Verdict groups shown in the legend and bars, in severity order. */
const GROUPS = [
  { key: "clean", label: "Trusted", className: "bg-ok", match: (v: Verdict) => v === "clean" },
  {
    key: "unknown",
    label: "Unknown",
    className: "bg-info",
    match: (v: Verdict) => v === "unknown",
  },
  {
    key: "suspicious",
    label: "Suspicious",
    className: "bg-warn",
    match: (v: Verdict) => v === "suspicious" || v === "pua",
  },
  {
    key: "malicious",
    label: "Threat",
    className: "bg-danger",
    match: (v: Verdict) => v === "malicious",
  },
] as const;

function toSegments(verdicts: Verdict[]): Segment[] {
  return GROUPS.map((g) => ({
    key: g.key,
    label: g.label,
    className: g.className,
    value: verdicts.filter(g.match).length,
  }));
}

interface AttentionItem {
  key: string;
  title: string;
  subtitle: string;
  verdict: Verdict;
  to: string;
}

function CoverageRow({
  icon: Icon,
  label,
  total,
  segments,
  to,
}: {
  icon: LucideIcon;
  label: string;
  total: number | undefined;
  segments: Segment[] | undefined;
  to: string;
}) {
  return (
    <Link to={to} className="group -mx-2 block rounded-xl px-2 py-2 hover:bg-surface-raised">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-[13.5px] whitespace-nowrap text-fg-muted group-hover:text-fg">
          <Icon aria-hidden className="size-4 shrink-0" strokeWidth={1.8} />
          <span className="truncate">{label}</span>
        </span>
        <span className="text-[22px] leading-none font-light tracking-[-0.02em] tabular-nums">
          {total ?? "–"}
        </span>
      </div>
      {segments ? (
        <SegmentBar segments={segments} label={label} />
      ) : (
        <Skeleton className="h-2 w-full rounded-full" />
      )}
    </Link>
  );
}

export function DashboardPage() {
  const processes = useProcesses(false);
  const startup = useStartupItems();
  const connections = useConnections(false);

  const processVerdicts = processes.data?.map((p) => p.assessment.verdict);
  const startupVerdicts = startup.data?.map((s) => s.assessment.verdict);
  const connectionVerdicts = connections.data?.map((c) => c.processVerdict ?? "unknown");

  const trust = useMemo(() => {
    if (!processes.data) return null;
    const total = processes.data.length;
    const verified = processes.data.filter((p) => p.signature.status === "valid").length;
    return { total, verified, share: total ? verified / total : 0 };
  }, [processes.data]);

  const legend = processVerdicts ? toSegments(processVerdicts) : null;

  const attention = useMemo<AttentionItem[] | null>(() => {
    if (!processes.data || !startup.data) return null;
    return [
      ...processes.data
        .filter((p) => needsAttention(p.assessment.verdict))
        .map((p) => ({
          key: `p-${p.pid}`,
          title: p.name,
          subtitle: `Running · PID ${p.pid}`,
          verdict: p.assessment.verdict,
          to: "/processes",
        })),
      ...startup.data
        .filter((s) => needsAttention(s.assessment.verdict))
        .map((s) => ({
          key: `s-${s.id}`,
          title: s.name,
          subtitle: "Starts automatically",
          verdict: s.assessment.verdict,
          to: "/startup",
        })),
    ].sort((a, b) => rank[b.verdict] - rank[a.verdict]);
  }, [processes.data, startup.data]);

  const internet = connections.data?.filter(
    (c) => c.state === "established" && c.remoteScope === "public",
  ).length;
  const listening = connections.data?.filter((c) => c.state === "listen").length;
  const upcoming = navigation.filter((n) => n.plannedFor);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="What is running, what starts with Windows, and what deserves a closer look."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader
            icon={ShieldCheck}
            tone="lime"
            title="Program trust"
            action={
              <span className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[12px] text-fg-muted">
                <span aria-hidden className="size-1.5 rounded-full bg-ok" />
                Live
              </span>
            }
          />
          <CardBody className="grid items-center gap-8 pt-2 md:grid-cols-[200px_92px_minmax(0,1fr)]">
            {trust ? (
              <Gauge
                value={trust.share}
                figure={`${Math.round(trust.share * 100)}%`}
                caption="verified"
                label={`${trust.verified} of ${trust.total} running programs carry a valid digital signature.`}
              />
            ) : (
              <Skeleton className="mx-auto size-52 rounded-full" />
            )}

            <dl className="space-y-4" aria-label="Running programs by status">
              {(legend ?? GROUPS.map((g) => ({ ...g, value: undefined }))).map((g) => (
                <div key={g.key}>
                  <dt className="flex items-center gap-1.5 text-[12px] text-fg-subtle">
                    <span aria-hidden className={`size-2 rounded-[3px] ${g.className}`} />
                    {g.label}
                  </dt>
                  <dd className="mt-0.5 text-[20px] leading-tight font-light tabular-nums">
                    {g.value ?? "–"}
                  </dd>
                </div>
              ))}
            </dl>

            <div>
              <div className="label-muted mb-1">By area</div>
              <CoverageRow
                icon={Cpu}
                label="Programs"
                to="/processes"
                total={processes.data?.length}
                segments={processVerdicts && toSegments(processVerdicts)}
              />
              <CoverageRow
                icon={Power}
                label="Startup"
                to="/startup"
                total={startup.data?.length}
                segments={startupVerdicts && toSegments(startupVerdicts)}
              />
              <CoverageRow
                icon={Network}
                label="Connections"
                to="/network"
                total={connections.data?.length}
                segments={connectionVerdicts && toSegments(connectionVerdicts)}
              />
            </div>
          </CardBody>
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <CardHeader icon={TriangleAlert} tone="amber" title="Needs attention" />
            <CardBody>
              {!attention ? (
                <div className="space-y-2">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-xl" />
                  ))}
                </div>
              ) : attention.length === 0 ? (
                <div className="flex items-start gap-3 rounded-xl bg-ok-muted px-4 py-3.5">
                  <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-ok-text" />
                  <div>
                    <p className="text-[14px] font-medium">Nothing needs your attention</p>
                    <p className="mt-0.5 text-[12.5px] text-fg-muted">
                      No running program or startup entry matched a suspicious pattern.
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="-mx-2">
                  {attention.slice(0, 5).map((item) => (
                    <li key={item.key}>
                      <Link
                        to={item.to}
                        className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-surface-raised"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px]">{item.title}</span>
                          <span className="block truncate text-[12px] text-fg-subtle">
                            {item.subtitle}
                          </span>
                        </span>
                        <VerdictBadge verdict={item.verdict} />
                        <ChevronRight aria-hidden className="size-4 text-fg-subtle" />
                      </Link>
                    </li>
                  ))}
                  {attention.length > 5 && (
                    <li className="px-2 pt-1 text-[12px] text-fg-subtle">
                      and {attention.length - 5} more
                    </li>
                  )}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader icon={Globe} tone="blue" title="Internet connections" />
            <CardBody>
              <Link to="/network" className="group block">
                <div className="text-[64px] leading-none font-light tracking-[-0.04em] tabular-nums">
                  {internet ?? <Skeleton className="h-16 w-32" />}
                </div>
                <p className="mt-3 flex items-center justify-between text-[13px] text-fg-muted group-hover:text-fg">
                  {listening !== undefined
                    ? `Active now · ${listening} ports listening`
                    : "Loading"}
                  <ChevronRight aria-hidden className="size-4 text-fg-subtle" />
                </p>
              </Link>
            </CardBody>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Coming next"
          description="Modules on the roadmap and the release that delivers them."
        />
        <CardBody className="flex flex-wrap gap-2">
          {upcoming.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-3.5 text-[13.5px] text-fg-muted transition-colors hover:bg-surface-raised hover:text-fg"
            >
              <item.icon aria-hidden className="size-4" strokeWidth={1.8} />
              {item.label}
              <span className="rounded-full bg-track px-1.5 text-[11px] text-fg-subtle">
                {item.plannedFor}
              </span>
            </Link>
          ))}
        </CardBody>
      </Card>
    </>
  );
}
