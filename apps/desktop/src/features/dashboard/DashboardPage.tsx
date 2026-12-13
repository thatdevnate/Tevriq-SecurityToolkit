import { CircleCheck, Cpu, Globe, Power, ScanSearch } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { navigation } from "@/app/navigation";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Gauge } from "@/components/ui/Gauge";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { VerdictBadge } from "@/components/ui/StatusBadge";
import { useConnections, useProcesses, useStartupItems } from "@/features/system/hooks";
import type { Verdict } from "@/lib/bindings";

interface AttentionItem {
  key: string;
  title: string;
  subtitle: string;
  verdict: Verdict;
  to: string;
}

const rank: Record<Verdict, number> = { malicious: 4, pua: 3, suspicious: 2, unknown: 1, clean: 0 };
const needsAttention = (v: Verdict) => rank[v] >= rank.suspicious;

function isMicrosoftClean(signer: string | null, verdict: Verdict) {
  return verdict === "clean" && (signer ?? "").toLowerCase().startsWith("microsoft");
}

export function DashboardPage() {
  const processes = useProcesses(false);
  const startup = useStartupItems();
  const connections = useConnections(false);

  const trust = useMemo(() => {
    const all = processes.data;
    if (!all) return null;
    const verified = all.filter((p) => p.signature.status === "valid").length;
    const uninspectable = all.filter((p) => p.signature.status === "unavailable").length;
    return {
      total: all.length,
      verified,
      uninspectable,
      other: all.length - verified - uninspectable,
    };
  }, [processes.data]);

  const attention = useMemo<AttentionItem[] | null>(() => {
    if (!processes.data || !startup.data) return null;
    const fromProcesses = processes.data
      .filter((p) => needsAttention(p.assessment.verdict))
      .map((p) => ({
        key: `p-${p.pid}`,
        title: p.name,
        subtitle: `Running program · PID ${p.pid}`,
        verdict: p.assessment.verdict,
        to: "/processes",
      }));
    const fromStartup = startup.data
      .filter((s) => needsAttention(s.assessment.verdict))
      .map((s) => ({
        key: `s-${s.id}`,
        title: s.name,
        subtitle: "Starts automatically",
        verdict: s.assessment.verdict,
        to: "/startup",
      }));
    return [...fromProcesses, ...fromStartup].sort((a, b) => rank[b.verdict] - rank[a.verdict]);
  }, [processes.data, startup.data]);

  const thirdPartyStartup = startup.data?.filter(
    (s) => !isMicrosoftClean(s.signature.signer, s.assessment.verdict),
  ).length;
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

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card>
          <CardHeader
            title="Program trust"
            action={
              trust && (
                <span className="rounded-full border border-accent/40 bg-accent-muted px-3 py-1 text-[12px] text-fg">
                  {trust.verified} of {trust.total} verified
                </span>
              )
            }
          />
          <CardBody className="pt-1">
            {trust ? (
              <>
                <Gauge
                  value={trust.total ? trust.verified / trust.total : 0}
                  figure={`${trust.total ? Math.round((trust.verified / trust.total) * 100) : 0}%`}
                  caption="Verified"
                  label={`${trust.verified} of ${trust.total} running programs carry a valid digital signature.`}
                />
                <dl className="-mt-6 grid grid-cols-2 gap-3 text-[12.5px]">
                  <div className="flex items-center gap-2">
                    <span aria-hidden className="bg-brand size-2.5 rounded-full" />
                    <dt className="text-fg-muted">Signed and trusted</dt>
                    <dd className="ml-auto tabular-nums">{trust.verified}</dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="size-2.5 rounded-full bg-[repeating-linear-gradient(-45deg,rgb(255_255_255/0.4)_0_2px,transparent_2px_4px)] ring-1 ring-white/25"
                    />
                    <dt className="text-fg-muted">Not verified</dt>
                    <dd className="ml-auto tabular-nums">{trust.total - trust.verified}</dd>
                  </div>
                </dl>
                <p className="mt-4 text-[12.5px] leading-relaxed text-fg-subtle">
                  {trust.uninspectable} are protected or system-owned and can only be checked with
                  administrator rights; {trust.other} are unsigned. Unsigned is common and not by
                  itself a problem.
                </p>
              </>
            ) : (
              <div className="grid place-items-center py-10">
                <Skeleton className="size-56 rounded-full" />
              </div>
            )}
          </CardBody>
        </Card>

        <Card className="flex flex-col">
          <CardHeader title="Needs attention" />
          <CardBody className="flex-1">
            {!attention ? (
              <div className="space-y-2.5">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-(--radius-control)" />
                ))}
              </div>
            ) : attention.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                <div className="grid size-12 place-items-center rounded-2xl bg-ok-muted">
                  <CircleCheck aria-hidden className="size-6 text-ok" />
                </div>
                <p className="mt-3 text-[15px] font-medium">Nothing needs your attention</p>
                <p className="mt-1 max-w-sm text-[13px] text-fg-muted">
                  No running program or startup entry matched a suspicious pattern.
                </p>
              </div>
            ) : (
              <ol className="space-y-2.5">
                {attention.slice(0, 5).map((item, index) => (
                  <li key={item.key}>
                    <Link
                      to={item.to}
                      className="flex items-center gap-4 rounded-(--radius-control) border border-border bg-white/[0.035] px-4 py-3 transition-colors hover:border-accent/50 hover:bg-white/[0.06]"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border-strong text-fg-muted">
                        {item.to === "/startup" ? (
                          <Power aria-hidden className="size-4" strokeWidth={1.75} />
                        ) : (
                          <Cpu aria-hidden className="size-4" strokeWidth={1.75} />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]">
                          <span className="text-fg-subtle">#{index + 1} · </span>
                          {item.title}
                        </span>
                        <span className="block truncate text-[12.5px] text-fg-subtle">
                          {item.subtitle}
                        </span>
                      </span>
                      <VerdictBadge verdict={item.verdict} />
                    </Link>
                  </li>
                ))}
                {attention.length > 5 && (
                  <li className="pt-1 text-[12.5px] text-fg-subtle">
                    and {attention.length - 5} more on the Processes and Startup pages
                  </li>
                )}
              </ol>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <StatTile
          label="Running programs"
          icon={Cpu}
          to="/processes"
          value={processes.data?.length}
          detail={trust ? `${trust.verified} with a trusted signature` : "Loading"}
        />
        <StatTile
          label="Third-party startup"
          icon={Power}
          to="/startup"
          value={thirdPartyStartup}
          detail={startup.data ? `of ${startup.data.length} auto-start entries` : "Loading"}
        />
        <StatTile
          label="Internet connections"
          icon={Globe}
          to="/network"
          value={internet}
          detail={listening !== undefined ? `${listening} ports listening` : "Loading"}
        />
      </div>

      <Card className="mt-4">
        <CardHeader title="Coming next" />
        <CardBody className="flex flex-wrap gap-2">
          {upcoming.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-border-strong px-4 text-[13.5px] text-fg-muted transition-colors hover:border-fg-subtle hover:text-fg"
            >
              <item.icon aria-hidden className="size-4" strokeWidth={1.75} />
              {item.label}
              <span className="text-fg-subtle">· {item.plannedFor}</span>
            </Link>
          ))}
          <span className="inline-flex h-9 items-center gap-2 px-2 text-[12.5px] text-fg-subtle">
            <ScanSearch aria-hidden className="size-4" />
            Security score arrives with Security Health
          </span>
        </CardBody>
      </Card>
    </>
  );
}
