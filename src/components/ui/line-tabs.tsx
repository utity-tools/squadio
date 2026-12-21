"use client";

import { Tabs } from "radix-ui";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// The same weight whether chosen or not, so choosing one moves none of the others.
const TAB =
  "-mb-px inline-flex items-center gap-1.5 border-b-2 border-transparent px-0.5 pb-2 @xs:px-1 text-body font-medium text-muted-foreground transition-colors duration-(--duration-fast) ease-snappy hover:text-foreground data-[state=active]:border-foreground data-[state=active]:text-foreground motion-reduce:transition-none pointer-coarse:min-h-11";

export type LineTab = {
  value: string;
  name: ReactNode;
  count?: number;
  /** Its panel; none where the page draws it elsewhere in the same tabs. */
  content?: ReactNode;
  /** The tab's own, such as where it is offered. */
  className?: string;
};

type LineTabPanelsProps = {
  tabs: readonly LineTab[];
  /** The tabs' own line, such as its padding in a card whose rows run to the edges. */
  listClassName?: string;
} & (
  | { label: string; labelledBy?: never }
  /** The id of the heading that names them. */
  | { label?: never; labelledBy: string }
);

type LineTabsProps = LineTabPanelsProps & {
  /** The tab it opens on; the first without one. */
  defaultValue?: string;
  className?: string;
};

/** Tabs on a line: a card's or a panel's parts. The other kind is the list's, in its header. */
export function LineTabs({ defaultValue, className, ...panels }: LineTabsProps) {
  return (
    <Tabs.Root
      defaultValue={defaultValue ?? panels.tabs[0]?.value}
      className={cn("flex min-w-0 flex-col gap-6", className)}
    >
      <LineTabPanels {...panels} />
    </Tabs.Root>
  );
}

/** The line and its panels, inside a `Tabs.Root` of the page's own. */
export function LineTabPanels({ tabs, listClassName, label, labelledBy }: LineTabPanelsProps) {
  return (
    <>
      <div className="@container">
        <Tabs.List
          aria-label={label}
          aria-labelledby={labelledBy}
          // By its own width: in the narrowest, a small phone or the rail, they share out one line.
          className={cn(
            "flex flex-wrap justify-between gap-x-1 gap-y-1 border-b @xs:justify-start @xs:gap-x-2 @md:gap-x-6",
            listClassName,
          )}
        >
          {tabs.map(({ value, name, count, className }) => (
            <Tabs.Trigger key={value} value={value} className={cn(TAB, className)}>
              {name}
              {/* A space, so the name reads "History 3" rather than run together. */}
              {count !== undefined && " "}
              {count !== undefined && <LineCount>{count}</LineCount>}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </div>
      {tabs.map(
        ({ value, content }) =>
          content !== undefined && (
            <Tabs.Content key={value} value={value}>
              {content}
            </Tabs.Content>
          ),
      )}
    </>
  );
}

/** How many a tab holds, or the panel it would be a tab of. */
export function LineCount({ children }: { children: number }) {
  return (
    <span className="rounded-full bg-muted px-1.5 text-caption font-medium text-foreground tabular-nums">
      {children}
    </span>
  );
}
