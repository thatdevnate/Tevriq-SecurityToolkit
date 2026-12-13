import { describe, expect, it } from "vitest";
import { formatEndpoint, formatKib, formatPercent, formatRelative, splitPath } from "./format";

describe("format", () => {
  it("formats memory sizes", () => {
    expect(formatKib(512)).toBe("512 KB");
    expect(formatKib(5 * 1024)).toBe("5.0 MB");
    expect(formatKib(300 * 1024)).toBe("300 MB");
    expect(formatKib(2 * 1024 * 1024)).toBe("2.0 GB");
  });

  it("formats CPU percentages", () => {
    expect(formatPercent(0.04)).toBe("0%");
    expect(formatPercent(3.456)).toBe("3.5%");
    expect(formatPercent(42.4)).toBe("42%");
  });

  it("formats relative times", () => {
    const now = Date.parse("2026-12-12T12:00:00Z");
    expect(formatRelative("2026-12-12T11:59:40Z", now)).toBe("Just now");
    expect(formatRelative("2026-12-12T11:50:00Z", now)).toBe("10 min ago");
    expect(formatRelative("2026-12-10T12:00:00Z", now)).toBe("2 days ago");
    expect(formatRelative(null, now)).toBe("Unknown");
  });

  it("brackets IPv6 endpoints", () => {
    expect(formatEndpoint("10.0.0.1", 443)).toBe("10.0.0.1:443");
    expect(formatEndpoint("::1", 80)).toBe("[::1]:80");
    expect(formatEndpoint("0.0.0.0", null)).toBe("0.0.0.0");
  });

  it("splits Windows paths", () => {
    expect(splitPath(String.raw`C:\Windows\System32\svchost.exe`)).toEqual({
      dir: String.raw`C:\Windows\System32`,
      file: "svchost.exe",
    });
    expect(splitPath("System")).toEqual({ dir: "", file: "System" });
  });
});
