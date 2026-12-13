import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Settings } from "@/lib/bindings";
import { commands, unwrap } from "@/lib/ipc";

export const settingsKeys = {
  settings: ["settings"] as const,
  appInfo: ["app-info"] as const,
};

export function useSettings() {
  return useQuery({
    queryKey: settingsKeys.settings,
    queryFn: () => unwrap(() => commands.getSettings()),
  });
}

export function useUpdateSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (settings: Settings) => unwrap(() => commands.updateSettings(settings)),
    onMutate: async (next) => {
      await client.cancelQueries({ queryKey: settingsKeys.settings });
      const previous = client.getQueryData<Settings>(settingsKeys.settings);
      client.setQueryData(settingsKeys.settings, next);
      return { previous };
    },
    onError: (_error, _next, context) => {
      if (context?.previous) client.setQueryData(settingsKeys.settings, context.previous);
    },
    onSettled: (saved) => {
      if (saved) client.setQueryData(settingsKeys.settings, saved);
    },
  });
}

export function useAppInfo() {
  return useQuery({
    queryKey: settingsKeys.appInfo,
    queryFn: () => unwrap(() => commands.getAppInfo()),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
