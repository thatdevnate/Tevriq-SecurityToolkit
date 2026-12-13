import { ArrowRight, HardDrive, ShieldCheck, WifiOff } from "lucide-react";
import { Link } from "react-router";
import { navigation } from "@/app/navigation";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const upcoming = navigation.filter((item) => item.plannedFor);

const principles = [
  {
    icon: HardDrive,
    title: "Local by default",
    body: "Results, history, and settings are stored only on this PC.",
  },
  {
    icon: WifiOff,
    title: "Nothing uploaded without consent",
    body: "Online lookups are off until you enable them, and each one asks first.",
  },
  {
    icon: ShieldCheck,
    title: "Works alongside Defender",
    body: "Tevriq never disables, replaces, or interferes with Microsoft Defender.",
  },
];

export function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="An overview of your PC's security posture and what needs your attention."
      />

      <Card className="mb-4">
        <CardBody className="flex items-center gap-4 py-5">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-muted">
            <ShieldCheck aria-hidden className="size-5 text-accent" />
          </div>
          <div>
            <p className="text-[15px] font-semibold">Tevriq is installed and ready</p>
            <p className="mt-0.5 text-[13.5px] text-fg-muted">
              No checks have run yet. Security modules are being added release by release; your
              overview will appear here as they ship.
            </p>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Roadmap" description="Modules and the release that delivers them." />
          <ul className="divide-y divide-border">
            {upcoming.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className="group flex items-center gap-3.5 px-5 py-3 transition-colors duration-150 hover:bg-surface-hover/50"
                >
                  <item.icon aria-hidden className="size-4 shrink-0 text-fg-subtle" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-medium">{item.label}</div>
                    <div className="truncate text-[12.5px] text-fg-muted">{item.description}</div>
                  </div>
                  <span className="rounded-full border border-border-strong px-2 py-0.5 text-[11px] text-fg-muted tabular-nums">
                    {item.plannedFor}
                  </span>
                  <ArrowRight
                    aria-hidden
                    className="size-4 text-fg-subtle opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="How Tevriq works" />
          <CardBody className="space-y-4">
            {principles.map((p) => (
              <div key={p.title} className="flex gap-3">
                <p.icon aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
                <div>
                  <div className="text-[13.5px] font-medium">{p.title}</div>
                  <div className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">{p.body}</div>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
