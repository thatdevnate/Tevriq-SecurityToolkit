import { useMutation, useQuery } from "@tanstack/react-query";
import { commands, unwrap } from "@/lib/ipc";

export const systemKeys = {
  context: ["system", "context"] as const,
  processes: ["system", "processes"] as const,
  connections: ["system", "connections"] as const,
  startup: ["system", "startup"] as const,
};

export function useSystemContext() {
  return useQuery({
    queryKey: systemKeys.context,
    queryFn: () => unwrap(() => commands.getSystemContext()),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** Live processes. Polls every 5 seconds while `live` is on. */
export function useProcesses(live: boolean) {
  return useQuery({
    queryKey: systemKeys.processes,
    queryFn: () => unwrap(() => commands.listProcesses()),
    refetchInterval: live ? 5000 : false,
  });
}

export function useConnections(live: boolean) {
  return useQuery({
    queryKey: systemKeys.connections,
    queryFn: () => unwrap(() => commands.listConnections()),
    refetchInterval: live ? 5000 : false,
  });
}

/** Startup entries change rarely and are slower to collect; no polling. */
export function useStartupItems() {
  return useQuery({
    queryKey: systemKeys.startup,
    queryFn: () => unwrap(() => commands.listStartupItems()),
    staleTime: 60_000,
  });
}

export function useRevealInExplorer() {
  return useMutation({
    mutationFn: (path: string) => unwrap(() => commands.revealInExplorer(path)),
  });
}
