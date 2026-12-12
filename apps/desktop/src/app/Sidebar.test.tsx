import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/renderWithProviders";
import { Sidebar } from "./Sidebar";

describe("Sidebar", () => {
  it("lists every module in the agreed order", () => {
    renderWithProviders(<Sidebar />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    const labels = within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent?.replace(/v\d+\.\d+$/, ""));
    expect(labels).toEqual([
      "Dashboard",
      "Scan",
      "Processes",
      "Network",
      "Startup",
      "Security Health",
      "Quarantine",
      "History",
      "Settings",
    ]);
  });

  it("marks the current route as active", () => {
    renderWithProviders(<Sidebar />, { route: "/network" });
    expect(screen.getByRole("link", { name: /Network/ })).toHaveAttribute("aria-current", "page");
  });
});
