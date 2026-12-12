import { commands, type IpcError, type Result } from "./bindings";

/** Thrown when a Tevriq IPC command returns an error. */
export class TevriqError extends Error {
  readonly code: IpcError["code"];

  constructor(error: IpcError) {
    super(error.message);
    this.name = "TevriqError";
    this.code = error.code;
  }
}

/** True when running inside the Tauri shell rather than a plain browser. */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Runs an IPC command and converts its tauri-specta `Result` into a resolved
 * value or a thrown `TevriqError`, which is the shape TanStack Query expects.
 * Takes a function so nothing is invoked when running outside Tauri.
 */
export async function unwrap<T>(call: () => Promise<Result<T, IpcError>>): Promise<T> {
  if (!isTauri()) {
    throw new TevriqError({
      code: "internal",
      message: "Tevriq's system features are only available in the desktop app.",
    });
  }
  const result = await call();
  if (result.status === "error") {
    throw new TevriqError(result.error);
  }
  return result.data;
}

export { commands };
