import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { StartupItem } from "@/lib/bindings";
import { renderWithProviders } from "@/test/renderWithProviders";
import { StartupPage } from "./StartupPage";

const base: Omit<StartupItem, "id" | "name" | "signature" | "assessment"> = {
  command: String.raw`"C:\x.exe"`,
  executable: String.raw`C:\x.exe`,
  fileExists: true,
  source: { type: "registry", key: "HKCU\\Run", value: "x" },
  scope: "current_user",
  enabled: true,
  location: "other",
};

const items: StartupItem[] = [
  {
    ...base,
    id: "1",
    name: "Windows Defender notification",
    signature: { status: "valid", signer: "Microsoft Windows", kind: "catalog" },
    assessment: {
      verdict: "clean",
      confidence: "high",
      reasons: [{ label: "Valid signature", detail: "ok" }],
    },
  },
  {
    ...base,
    id: "2",
    name: "Updater",
    signature: { status: "unsigned", signer: null, kind: null },
    assessment: {
      verdict: "suspicious",
      confidence: "medium",
      reasons: [
        { label: "Encoded PowerShell", detail: "Runs PowerShell with an encoded command." },
      ],
    },
  },
];

vi.mock("@/features/system/hooks", () => ({
  useStartupItems: () => ({
    data: items,
    isPending: false,
    isFetching: false,
    error: null,
    dataUpdatedAt: 0,
    refetch: vi.fn(),
  }),
  useRevealInExplorer: () => ({ mutate: vi.fn(), isPending: false, error: null }),
}));

describe("StartupPage", () => {
  it("hides clean Microsoft-signed entries by default", async () => {
    renderWithProviders(<StartupPage />);
    const table = screen.getByRole("table", { name: "Startup entries" });
    expect(within(table).queryByText("Windows Defender notification")).not.toBeInTheDocument();
    expect(within(table).getByText("Updater")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("switch", { name: /Hide Microsoft-signed/ }));
    expect(within(table).getByText("Windows Defender notification")).toBeInTheDocument();
  });

  it("shows the reasons behind a suspicious entry", async () => {
    renderWithProviders(<StartupPage />);
    await userEvent.click(screen.getByText("Updater"));
    const details = screen.getByRole("complementary", { name: "Details" });
    expect(within(details).getByText("Encoded PowerShell")).toBeInTheDocument();
    expect(within(details).getByText(/not confirmed malware/)).toBeInTheDocument();
  });
});
