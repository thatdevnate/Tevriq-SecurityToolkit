import { NavLink } from "react-router";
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
    <aside className="flex w-58 shrink-0 flex-col border-r border-border bg-surface">
      <div className="flex h-14 items-center gap-2.5 px-5">
        <img src="/logo.svg" alt="" className="size-6" />
        <span className="text-[15px] font-semibold tracking-[-0.01em]">Tevriq</span>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
        {groupBySection(navigation).map(([section, items]) => (
          <div key={section} className="mt-4 first:mt-1">
            {sectionLabels[section] && (
              <div className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wide text-fg-subtle uppercase">
                {sectionLabels[section]}
              </div>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.path === "/"}
                    className={({ isActive }) =>
                      cn(
                        "group flex h-8.5 items-center gap-2.5 rounded-(--radius-control) px-2.5 text-[13.5px] transition-colors duration-150",
                        isActive
                          ? "bg-surface-hover text-fg"
                          : "text-fg-muted hover:bg-surface-hover/60 hover:text-fg",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          aria-hidden
                          className={cn(
                            "size-4",
                            isActive ? "text-accent" : "text-fg-subtle group-hover:text-fg-muted",
                          )}
                        />
                        <span className="flex-1">{item.label}</span>
                        {item.plannedFor && (
                          <span className="text-[10.5px] text-fg-subtle tabular-nums">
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

      <div className="border-t border-border px-5 py-3.5 text-[12px] text-fg-subtle">
        <div className="flex items-center gap-2">
          <span aria-hidden className="size-1.5 rounded-full bg-ok" />
          <span>All data stays on this PC</span>
        </div>
        <div className="mt-1 tabular-nums">{info ? `Version ${info.version}` : " "}</div>
      </div>
    </aside>
  );
}
