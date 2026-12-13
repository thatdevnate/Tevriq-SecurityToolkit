import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { useSettings } from "@/features/settings/hooks";
import { Sidebar } from "./Sidebar";

export function AppShell() {
  const { pathname } = useLocation();
  const { data: settings } = useSettings();

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = String(
      settings?.appearance.reduceMotion ?? false,
    );
  }, [settings?.appearance.reduceMotion]);

  return (
    <div className="flex h-full gap-4 p-3">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        {/* Keyed on path so each page fades in on navigation. */}
        <div key={pathname} className="mx-auto max-w-6xl animate-fade-in px-5 pt-4 pb-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
