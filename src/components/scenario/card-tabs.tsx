"use client";

import { Tabs } from "radix-ui";
import type { ReactNode } from "react";

const TAB =
  "-mb-px border-b-2 border-transparent px-1 pb-2 text-body font-medium text-muted-foreground transition-colors duration-(--duration-fast) ease-snappy hover:text-foreground data-[state=active]:border-foreground data-[state=active]:text-foreground motion-reduce:transition-none";

/** The tabs of a card in the right panel, a scenario's or a revision's; it opens on the first. */
export function CardTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: readonly { value: string; label: string; content: ReactNode }[];
}) {
  return (
    <Tabs.Root defaultValue={tabs[0]?.value} className="flex flex-col gap-5">
      <Tabs.List aria-label={label} className="flex gap-5 border-b">
        {tabs.map((tab) => (
          <Tabs.Trigger key={tab.value} value={tab.value} className={TAB}>
            {tab.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab) => (
        <Tabs.Content key={tab.value} value={tab.value}>
          {tab.content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
