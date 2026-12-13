import { NavLink } from "react-router";
import { LogoMark } from "@/components/ui/LogoMark";
import { useAppInfo } from "@/features/settings/hooks";
import { useSystemContext } from "@/features/system/hooks";
import { cn } from "@/lib/cn";
import { type NavItem, navigation } from "./navigation";

/** The four live views get large quick-access tiles, as in the reference. */
const TILE_PATHS = ["/", "/processes", "/network", "/startup"];

const tiles = TILE_PATHS.map((p) => navigation.find((n) => n.path === p)).filter(
  (n): n is NavItem => n !== undefined,
);
const listed = navigation.filter((n) => !TILE_PATHS.includes(n.path));

function Tile({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      className={({ isActive }) =>
        cn(
          "flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border text-[13px] transition-colors duration-150",
          isActive
            ? "border-transparent bg-accent text-accent-fg shadow-(--shadow-pop)"
            : "border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg",
        )
      }
    >
      <item.icon aria-hidden className="size-5" strokeWidth={1.9} />
      {item.label}
    </NavLink>
  );
}

function Identity() {
  const { data: context } = useSystemContext();
  const { data: info } = useAppInfo();
  const name = context?.userName ?? "This PC";
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-raised px-3 py-2.5">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-[14px] font-medium text-white uppercase"
      >
        {name.slice(0, 1)}
      </span>
      <div className="min-w-0 text-[12.5px] leading-tight">
        <div className="truncate font-medium text-fg">{name}</div>
        <div className="truncate text-fg-subtle">
          {context ? (context.isElevated ? "Administrator" : "Standard user") : " "}
          {info && ` · v${info.version}`}
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="flex w-[268px] shrink-0 flex-col rounded-(--radius-panel) border border-border bg-panel shadow-(--shadow-card)">
      <div className="flex h-[72px] items-center gap-3 px-5">
        <LogoMark className="size-8" />
        <span className="text-[22px] font-normal tracking-[-0.02em]">Tevriq</span>
      </div>

      <nav aria-label="Main" className="flex flex-1 flex-col overflow-y-auto px-4 pb-4">
        <div className="grid grid-cols-2 gap-2">
          {tiles.map((item) => (
            <Tile key={item.path} item={item} />
          ))}
        </div>

        <div className="label-muted mt-6 mb-2 px-2">Modules</div>
        <ul className="space-y-0.5">
          {listed.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    "group flex h-10 items-center gap-3 rounded-(--radius-control) px-2.5 text-[14px] transition-colors duration-150",
                    isActive
                      ? "bg-surface-hover font-medium text-fg"
                      : "text-fg-muted hover:bg-surface-raised hover:text-fg",
                  )
                }
              >
                <item.icon aria-hidden strokeWidth={1.8} className="size-[18px] shrink-0" />
                <span className="flex-1 truncate">{item.label}</span>
                {item.plannedFor && (
                  <span className="rounded-full bg-track px-1.5 py-px text-[11px] text-fg-subtle tabular-nums">
                    {item.plannedFor}
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-4">
          <p className="mb-3 px-2 text-[12px] leading-snug text-fg-subtle">
            All data stays on this PC.
          </p>
          <Identity />
        </div>
      </nav>
    </aside>
  );
}
