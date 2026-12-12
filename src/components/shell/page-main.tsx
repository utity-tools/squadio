import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type PageMainProps = {
  /** A settings page centres its own narrower column, as the organization's do. */
  centered?: boolean;
  children: ReactNode;
};

/** An app page's column, 1240 px at most (design board "Inicio"), inside the layout's frame. */
export function PageMain({ centered = false, children }: PageMainProps) {
  return (
    <main
      className={cn(
        "flex w-full flex-1 flex-col gap-6 px-8 py-8 max-sm:px-4 max-sm:py-6",
        centered ? "items-center" : "max-w-page",
      )}
    >
      {children}
    </main>
  );
}
