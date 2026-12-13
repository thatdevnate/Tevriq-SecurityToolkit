import { TriangleAlert } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { SwitchRow } from "@/components/ui/Switch";
import { useRedactor } from "@/features/system/hooks";
import type { Settings } from "@/lib/bindings";
import { useAppInfo, useSettings, useUpdateSettings } from "./hooks";

export function SettingsPage() {
  const settings = useSettings();
  const update = useUpdateSettings();
  const info = useAppInfo();
  const redact = useRedactor() ?? ((v: string) => v);

  const patch = (fn: (draft: Settings) => void) => {
    if (!settings.data) return;
    const next = structuredClone(settings.data);
    fn(next);
    update.mutate(next);
  };

  return (
    <>
      <PageHeader
        title="Settings"
        description="Preferences, privacy controls, and application details."
      />

      {(settings.error || update.error) && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-3 rounded-(--radius-card) border border-danger/30 bg-danger-muted px-4 py-3 text-[13px] text-fg"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-danger-text" />
          <span>{(settings.error ?? update.error)?.message}</span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Appearance" />
          <CardBody className="divide-y divide-border py-1">
            {settings.data ? (
              <>
                <SwitchRow
                  label="Reduce motion"
                  description="Turn off non-essential animations."
                  checked={settings.data.appearance.reduceMotion}
                  onCheckedChange={(v) =>
                    patch((s) => {
                      s.appearance.reduceMotion = v;
                    })
                  }
                />
                <SwitchRow
                  label="Compact tables"
                  description="Show more rows on data-heavy pages."
                  checked={settings.data.appearance.compactTables}
                  onCheckedChange={(v) =>
                    patch((s) => {
                      s.appearance.compactTables = v;
                    })
                  }
                />
              </>
            ) : (
              <SettingsSkeleton />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Privacy"
            description="Tevriq works fully offline. Nothing leaves this PC unless you allow it."
          />
          <CardBody className="divide-y divide-border py-1">
            {settings.data ? (
              <>
                <SwitchRow
                  label="Allow optional online services"
                  description="Required before VirusTotal lookups or AI explanations can be used. Each lookup still asks for your confirmation."
                  checked={settings.data.privacy.allowExternalServices}
                  onCheckedChange={(v) =>
                    patch((s) => {
                      s.privacy.allowExternalServices = v;
                    })
                  }
                />
                <SwitchRow
                  label="Hide personal details"
                  description="Replaces your Windows user name, PC name, and profile folder in everything Tevriq shows. Useful for screenshots and screen sharing."
                  checked={settings.data.privacy.hidePersonalDetails}
                  onCheckedChange={(v) =>
                    patch((s) => {
                      s.privacy.hidePersonalDetails = v;
                    })
                  }
                />
              </>
            ) : (
              <SettingsSkeleton />
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="About Tevriq" />
          <CardBody>
            <dl className="grid grid-cols-[160px_1fr] gap-x-6 gap-y-2.5 text-[13px]">
              <Row label="Version" value={info.data?.version} />
              <Row label="Data folder" value={info.data && redact(info.data.dataDir)} mono />
              <Row label="Log folder" value={info.data && redact(info.data.logDir)} mono />
              <Row label="Database schema" value={info.data && `v${info.data.schemaVersion}`} />
            </dl>
            <p className="mt-5 text-[12.5px] leading-relaxed text-fg-subtle">
              Tevriq is open-source software released under the MIT License. It complements
              Microsoft Defender and is not a replacement for it.
            </p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function Row({ label, value, mono }: { label: string; value?: string; mono?: boolean }) {
  return (
    <>
      <dt className="text-fg-muted">{label}</dt>
      <dd className={mono ? "selectable truncate font-mono text-[12.5px]" : "text-fg"}>
        {value ?? <Skeleton className="h-4 w-48" />}
      </dd>
    </>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-4 py-3.5">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-3.5 w-64" />
    </div>
  );
}
