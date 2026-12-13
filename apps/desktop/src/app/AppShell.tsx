import { ChevronRight, Monitor, ShieldCheck, ShieldHalf } from "lucide-react";
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { useSettings } from "@/features/settings/hooks";
import { useSystemContext } from "@/features/system/hooks";
import { navigation } from "./navigation";
import { Sidebar } from "./Sidebar";

function TopBar() {
  const { pathname } = useLocation();
  const { data: context } = useSystemContext();
  const page = navigation.find((n) => n.path === pathname) ?? navigation[0];
  const PageIcon = page?.icon ?? Monitor;

  return (
    <header className="glass flex h-16 shrink-0 items-center gap-3 rounded-(--radius-panel) px-5">
      <div className="grid size-9 place-items-center rounded-xl border border-border-strong text-fg-muted">
        <Monitor aria-hidden className="size-4" strokeWidth={1.75} />
      </div>
      <span className="text-[15px] text-fg-muted">{context?.computerName ?? "This PC"}</span>
      <ChevronRight aria-hidden className="size-4 text-fg-subtle" />
      <div className="grid size-9 place-items-center rounded-xl border border-border-strong text-fg">
        <PageIcon aria-hidden className="size-4" strokeWidth={1.75} />
      </div>
      <span className="text-[15px] font-medium">{page?.label}</span>

      {context && (
        <div
          className="ml-auto inline-flex items-center gap-2 rounded-full border border-border-strong px-3 py-1.5 text-[12.5px] text-fg-muted"
          title={
            context.isElevated
              ? "Tevriq is running with administrator rights."
              : "Tevriq is running as a standard user, by design. Some protected items cannot be inspected."
          }
        >
          {context.isElevated ? (
            <ShieldCheck aria-hidden className="size-3.5 text-warn" />
          ) : (
            <ShieldHalf aria-hidden className="size-3.5 text-ok" />
          )}
          {context.isElevated ? "Administrator" : "Standard user"}
          {context.userName && <span className="text-fg-subtle">· {context.userName}</span>}
        </div>
      )}
    </header>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  const { data: settings } = useSettings();

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(
      settings?.appearance.reduceMotion ?? false,
    );
  }, [settings?.appearance.reduceMotion]);

  return (
    <div className="flex h-full gap-3 p-3">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-y-auto rounded-(--radius-panel)">
          {/* Keyed on path so each page fades in on navigation. */}
          <div key={pathname} className="mx-auto max-w-6xl animate-fade-in px-4 pt-5 pb-10">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
