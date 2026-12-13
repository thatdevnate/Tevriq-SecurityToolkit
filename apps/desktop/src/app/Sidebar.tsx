import { HardDrive } from "lucide-react";
import { NavLink } from "react-router";
import { LogoMark } from "@/components/ui/LogoMark";
import { useAppInfo } from "@/features/settings/hooks";
import { cn } from "@/lib/cn";
import { type NavItem, navigation, sectionLabels } from "./navigation";

function groupBySection(items: NavItem[]) {
  const groups = new Map<NavItem["section"], NavItem[]>();
  for (const item of items) {
    const list = groups.get(item.section) ?? [];
    list.push(item);
    groups.set(item.section, list);
  }
  return [...groups.entries()];
}

export function Sidebar() {
  const { data: info } = useAppInfo();

  return (
    <aside className="glass flex w-[272px] shrink-0 flex-col rounded-(--radius-panel)">
      <div className="flex h-18 items-center gap-3 px-6">
        <LogoMark className="size-7 text-fg" />
        <span className="text-[19px] font-semibold tracking-[-0.01em]">Tevriq</span>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3.5 pb-4">
        {groupBySection(navigation).map(([section, items]) => (
          <div key={section} className="border-t border-border pt-4 pb-2 first:border-0 first:pt-1">
            {sectionLabels[section] && (
              <div className="eyebrow px-3 pb-2.5">{sectionLabels[section]}</div>
            )}
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.path === "/"}
                    className={({ isActive }) =>
                      cn(
                        "group flex h-11 items-center gap-3 rounded-(--radius-control) px-3 text-[14.5px] transition-colors duration-150",
                        isActive
                          ? "bg-white/[0.11] text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
                          : "text-fg-muted hover:bg-white/[0.05] hover:text-fg",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          aria-hidden
                          strokeWidth={1.75}
                          className={cn(
                            "size-[18px] shrink-0",
                            isActive ? "text-fg" : "text-fg-subtle group-hover:text-fg-muted",
                          )}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.plannedFor && (
                          <span className="rounded-full border border-border px-1.5 py-px text-[10.5px] text-fg-subtle tabular-nums">
                            {item.plannedFor}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="m-3.5 mt-0 rounded-(--radius-control) bg-white/[0.05] px-4 py-3 text-[12px] text-fg-subtle">
        <div className="flex items-center gap-2 text-fg-muted">
          <HardDrive aria-hidden className="size-3.5 text-ok" />
          All data stays on this PC
        </div>
        <div className="mt-1 tabular-nums">{info ? `Version ${info.version}` : " "}</div>
      </div>
    </aside>
  );
}
