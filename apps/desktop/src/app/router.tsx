import { createHashRouter } from "react-router";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { NetworkPage } from "@/features/network/NetworkPage";
import { PlannedFeaturePage } from "@/features/planned/PlannedFeaturePage";
import { ProcessesPage } from "@/features/processes/ProcessesPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { StartupPage } from "@/features/startup/StartupPage";
import { AppShell } from "./AppShell";
import { navigation } from "./navigation";

const implemented: Record<string, React.ReactNode> = {
  "/": <DashboardPage />,
  "/processes": <ProcessesPage />,
  "/network": <NetworkPage />,
  "/startup": <StartupPage />,
  "/settings": <SettingsPage />,
};

/**
 * Hash routing keeps every route resolvable from the bundled `index.html`
 * without relying on server-side fallbacks in the Tauri asset protocol.
 */
export const router = createHashRouter([
  {
    path: "/",
    element: <AppShell />,
    children: navigation.map((item) => ({
      ...(item.path === "/" ? { index: true } : { path: item.path.slice(1) }),
      element: implemented[item.path] ?? <PlannedFeaturePage item={item} />,
    })),
  },
]);
