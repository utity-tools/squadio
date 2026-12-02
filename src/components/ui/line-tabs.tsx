"use client";

import { Tabs } from "radix-ui";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// The same weight whether chosen or not, so choosing one moves none of the others.
const TAB =
  "-mb-px inline-flex items-center gap-1.5 border-b-2 border-transparent px-1 pb-2 text-body font-medium text-muted-foreground transition-colors duration-(--duration-fast) ease-snappy hover:text-foreground data-[state=active]:border-foreground data-[state=active]:text-foreground motion-reduce:transition-none pointer-coarse:min-h-11";

type LineTabsProps = {
  tabs: readonly { value: string; name: ReactNode; count?: number; content: ReactNode }[];
  /** The tab it opens on; the first without one. */
  defaultValue?: string;
  className?: string;
  /** The tabs' own line, such as its padding in a card whose rows run to the edges. */
  listClassName?: string;
} & (
  | { label: string; labelledBy?: never }
  /** The id of the heading that names them. */
  | { label?: never; labelledBy: string }
);

/** Tabs on a line: a card's or a panel's parts. The other kind is the list's, in its header. */
export function LineTabs({
  tabs,
  defaultValue,
  className,
  listClassName,
  label,
  labelledBy,
}: LineTabsProps) {
  return (
    <Tabs.Root
      defaultValue={defaultValue ?? tabs[0]?.value}
      className={cn("flex min-w-0 flex-col gap-6", className)}
    >
      <Tabs.List
        aria-label={label}
        aria-labelledby={labelledBy}
        className={cn("flex flex-wrap gap-x-2 gap-y-1 border-b sm:gap-x-6", listClassName)}
      >
        {tabs.map(({ value, name, count }) => (
          <Tabs.Trigger key={value} value={value} className={TAB}>
            {name}
            {/* A space, so the name reads "History 3" rather than run together. */}
            {count !== undefined && " "}
            {count !== undefined && <LineCount>{count}</LineCount>}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map(({ value, content }) => (
        <Tabs.Content key={value} value={value}>
          {content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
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
