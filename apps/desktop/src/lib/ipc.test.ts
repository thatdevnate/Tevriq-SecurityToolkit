import { afterEach, describe, expect, it } from "vitest";
import { TevriqError, unwrap } from "./ipc";

const tauriWindow = window as unknown as Record<string, unknown>;

describe("unwrap", () => {
  afterEach(() => {
    delete tauriWindow.__TAURI_INTERNALS__;
  });

  it("does not invoke commands outside the desktop app", async () => {
    let invoked = false;
    const call = () => {
      invoked = true;
      return Promise.resolve({ status: "ok" as const, data: 1 });
    };
    await expect(unwrap(call)).rejects.toThrow(/only available in the desktop app/);
    expect(invoked).toBe(false);
  });

  it("returns data on success", async () => {
    tauriWindow.__TAURI_INTERNALS__ = {};
    await expect(unwrap(() => Promise.resolve({ status: "ok", data: 42 }))).resolves.toBe(42);
  });

  it("throws a typed error on failure", async () => {
    tauriWindow.__TAURI_INTERNALS__ = {};
    const error = await unwrap(() =>
      Promise.resolve({ status: "error", error: { code: "storage", message: "nope" } }),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TevriqError);
    expect((error as TevriqError).code).toBe("storage");
  });
});
