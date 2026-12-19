import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type TopBarRowProps = {
  logo: ReactNode;
  /** The ☰ button. */
  menu: ReactNode;
  className?: string;
};

/** The bar below lg (design system, N-03): one 56 px row. It titles no page: its own bar does. */
export function TopBarRow({ logo, menu, className }: TopBarRowProps) {
  return (
    <div
      className={cn(
        "flex min-h-14 items-center justify-between gap-3 bg-background py-1 ps-4 pe-2",
        className,
      )}
    >
      {logo}
      {menu}
    </div>
  );
}
