import { ChevronRight, House } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { navigation } from "@/app/navigation";
import { IconTile } from "./Card";

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

/** Breadcrumb, a dark icon square, and a large light-weight title. */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  const { pathname } = useLocation();
  const page = navigation.find((n) => n.path === pathname);

  return (
    <header className="pb-6">
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-1.5 text-[12.5px]">
        <Link to="/" className="text-fg-subtle hover:text-fg" aria-label="Dashboard">
          <House aria-hidden className="size-3.5" />
        </Link>
        {pathname !== "/" && (
          <>
            <ChevronRight aria-hidden className="size-3.5 text-fg-subtle" />
            <span className="text-fg-muted">{title}</span>
          </>
        )}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {page && <IconTile icon={page.icon} tone="ink" size="lg" />}
          <div className="min-w-0">
            <h1 className="text-[34px] leading-tight font-light tracking-[-0.03em] text-fg">
              {title}
            </h1>
            <p className="mt-0.5 max-w-2xl text-[14px] text-fg-muted">{description}</p>
          </div>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
