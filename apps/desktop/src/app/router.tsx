import { createHashRouter } from "react-router";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { PlannedFeaturePage } from "@/features/planned/PlannedFeaturePage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { AppShell } from "./AppShell";
import { navigation } from "./navigation";

const implemented: Record<string, React.ReactNode> = {
  "/": <DashboardPage />,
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
