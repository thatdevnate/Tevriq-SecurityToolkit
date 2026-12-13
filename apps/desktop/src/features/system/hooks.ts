import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useSettings } from "@/features/settings/hooks";
import type { ConnectionInfo } from "@/lib/bindings";
import { commands, unwrap } from "@/lib/ipc";
import {
  createRedactor,
  HIDDEN_ADDRESS,
  isPublicAddress,
  type Redactor,
  redactDeep,
  restoreProfilePath,
} from "@/lib/redact";

export const systemKeys = {
  context: ["system", "context"] as const,
  processes: ["system", "processes"] as const,
  connections: ["system", "connections"] as const,
  startup: ["system", "startup"] as const,
};

const fetchContext = () => unwrap(() => commands.getSystemContext());

/**
 * Returns a redactor when "Hide personal details" is on, otherwise null.
 * Redaction happens here, in the data layer, so no page can forget it.
 */
export function useRedactor(): Redactor | null {
  const { data: settings } = useSettings();
  const { data: raw } = useQuery({
    queryKey: systemKeys.context,
    queryFn: fetchContext,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const hide = settings?.privacy.hidePersonalDetails ?? false;
  return useMemo(() => (hide && raw ? createRedactor(raw) : null), [hide, raw]);
}

/** A `select` function that redacts query data when required. */
function useRedactedSelect<T>() {
  const redactor = useRedactor();
  return useCallback((data: T) => (redactor ? redactDeep(data, redactor) : data), [redactor]);
}

export function useSystemContext() {
  return useQuery({
    queryKey: systemKeys.context,
    queryFn: fetchContext,
    staleTime: Number.POSITIVE_INFINITY,
    select: useRedactedSelect(),
  });
}

/** Live processes. Polls every 5 seconds while `live` is on. */
export function useProcesses(live: boolean) {
  return useQuery({
    queryKey: systemKeys.processes,
    queryFn: () => unwrap(() => commands.listProcesses()),
    refetchInterval: live ? 5000 : false,
    select: useRedactedSelect(),
  });
}

export function useConnections(live: boolean) {
  const redactor = useRedactor();
  const select = useCallback(
    (data: ConnectionInfo[]) =>
      redactor
        ? redactDeep(data, redactor).map((c) =>
            // This PC's own public address identifies the user on the internet.
            isPublicAddress(c.localAddress) ? { ...c, localAddress: HIDDEN_ADDRESS } : c,
          )
        : data,
    [redactor],
  );
  return useQuery({
    queryKey: systemKeys.connections,
    queryFn: () => unwrap(() => commands.listConnections()),
    refetchInterval: live ? 5000 : false,
    select,
  });
}

/** Startup entries change rarely and are slower to collect; no polling. */
export function useStartupItems() {
  return useQuery({
    queryKey: systemKeys.startup,
    queryFn: () => unwrap(() => commands.listStartupItems()),
    staleTime: 60_000,
    select: useRedactedSelect(),
  });
}

/** Opens Explorer at a file. Restores the real path if it was redacted. */
export function useRevealInExplorer() {
  const { data: raw } = useQuery({
    queryKey: systemKeys.context,
    queryFn: fetchContext,
    staleTime: Number.POSITIVE_INFINITY,
  });
  return useMutation({
    mutationFn: (path: string) =>
      unwrap(() => commands.revealInExplorer(restoreProfilePath(path, raw?.userName ?? null))),
  });
}
