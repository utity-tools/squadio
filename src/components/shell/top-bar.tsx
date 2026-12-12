import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { ShellPlacement } from "./placement";

type TopBarRowProps = {
  logo: ReactNode;
  /** The way back, as `Breadcrumbs`; an app page's is in its own bar. */
  trail?: ReactNode;
  /** The ☰ button. */
  menu: ReactNode;
  className?: string;
};

/** The bar below lg (design system, N-03): one 56 px row, where only the trail gives way. */
export function TopBarRow({ logo, trail, menu, className }: TopBarRowProps) {
  return (
    <div className={cn("flex min-h-14 items-center gap-3 bg-background py-1 ps-4 pe-2", className)}>
      {logo}
      {trail && <span aria-hidden className="h-6 w-px bg-border max-sm:hidden" />}
      <div className="min-w-0 flex-1">
        <ShellPlacement value="bar">{trail}</ShellPlacement>
      </div>
      {menu}
    </div>
  );
}
