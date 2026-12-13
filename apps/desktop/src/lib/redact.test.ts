import { describe, expect, it } from "vitest";
import { createRedactor, redactDeep } from "./redact";

const redact = createRedactor({ userName: "alex", computerName: "LAPTOP" });

describe("createRedactor", () => {
  it("replaces the user name in profile paths", () => {
    expect(redact(String.raw`C:\Users\alex\AppData\Local\app.exe`)).toBe(
      String.raw`C:\Users\user\AppData\Local\app.exe`,
    );
    expect(redact(String.raw`"C:\Users\Alex\Downloads\x.exe" --run`)).toBe(
      String.raw`"C:\Users\user\Downloads\x.exe" --run`,
    );
    expect(redact(String.raw`C:\Users\alex`)).toBe(String.raw`C:\Users\user`);
  });

  it("does not touch longer names that merely start with the user name", () => {
    expect(redact(String.raw`C:\Users\alexandra\x.exe`)).toBe(String.raw`C:\Users\alexandra\x.exe`);
  });

  it("replaces whole user and machine fields", () => {
    expect(redact("alex")).toBe("user");
    expect(redact(String.raw`LAPTOP\alex`)).toBe(String.raw`PC\user`);
    expect(redact("LAPTOP")).toBe("PC");
  });

  it("leaves ordinary text alone", () => {
    expect(redact("Dell Laptop Service")).toBe("Dell Laptop Service");
    expect(redact("alexa-helper.exe")).toBe("alexa-helper.exe");
  });

  it("is a no-op without identity information", () => {
    const none = createRedactor({ userName: null, computerName: null });
    expect(none(String.raw`C:\Users\alex\x`)).toBe(String.raw`C:\Users\alex\x`);
  });
});

describe("redactDeep", () => {
  it("redacts strings at any depth and keeps other values", () => {
    const input = {
      pid: 42,
      path: String.raw`C:\Users\alex\a.exe`,
      user: "alex",
      nested: [{ command: String.raw`C:\Users\alex\b.exe` }],
      flag: true,
      missing: null,
    };
    expect(redactDeep(input, redact)).toEqual({
      pid: 42,
      path: String.raw`C:\Users\user\a.exe`,
      user: "user",
      nested: [{ command: String.raw`C:\Users\user\b.exe` }],
      flag: true,
      missing: null,
    });
  });
});

describe("restoreProfilePath", () => {
  it("restores the real profile folder for file actions", async () => {
    const { restoreProfilePath } = await import("./redact");
    expect(restoreProfilePath(String.raw`C:\Users\user\a.exe`, "alex")).toBe(
      String.raw`C:\Users\alex\a.exe`,
    );
    expect(restoreProfilePath(String.raw`C:\Program Files\a.exe`, "alex")).toBe(
      String.raw`C:\Program Files\a.exe`,
    );
  });
});

describe("isPublicAddress", () => {
  it("treats only internet-routable addresses as public", async () => {
    const { isPublicAddress } = await import("./redact");
    for (const a of ["8.8.8.8", "2606:4700::1111", "2a02:1810::5", "::ffff:8.8.4.4"]) {
      expect(isPublicAddress(a)).toBe(true);
    }
    for (const a of [
      "127.0.0.1",
      "0.0.0.0",
      "10.1.2.3",
      "172.20.0.1",
      "192.168.1.5",
      "169.254.3.3",
      "100.100.1.1",
      "::",
      "::1",
      "fe80::1",
      "fd12::3",
      "::ffff:192.168.0.2",
    ]) {
      expect(isPublicAddress(a)).toBe(false);
    }
  });
});
