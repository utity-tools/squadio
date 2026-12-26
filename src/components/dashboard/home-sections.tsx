"use client";

import { useTranslations } from "next-intl";
import { Tabs } from "radix-ui";
import { type ReactNode, useRef } from "react";

import { useListQuery } from "@/components/ui/filter-list";
import { type LineTab, LineTabPanels } from "@/components/ui/line-tabs";
import { useAtLeast } from "@/components/ui/use-at-least";
import { cn } from "@/lib/utils";

const SECTIONS = ["inbox", "projects", "occupancy"] as const;
export type HomeSection = (typeof SECTIONS)[number];

/** Tailwind's `@3xl`: from here up every section is a card in view, and there are no tabs. */
const WIDE_REM = 48;

type HomeSectionsProps = {
  /** What the first section is to this reader: their inbox, or what waits on the organization. */
  inboxName: string;
  projectCount: number;
  inbox: ReactNode;
  projects: ReactNode;
  /** Null while nobody is active: there is no such section. */
  occupancy: ReactNode | null;
};

const read = (query: URLSearchParams): HomeSection =>
  SECTIONS.find((section) => section === query.get("tab")) ?? "inbox";

function write(current: URLSearchParams, section: HomeSection) {
  current.set("tab", section);
  return `?${current}`;
}

/**
 * Inicio's sections, each drawn once (ADR 0019): narrow they are tabs, the open one in the URL;
 * from `@3xl` they are cards side by side, all in view.
 */
export function HomeSections({
  inboxName,
  projectCount,
  inbox,
  projects,
  occupancy,
}: HomeSectionsProps) {
  const t = useTranslations("Dashboard");
  const root = useRef<HTMLDivElement>(null);
  const tabbed = useAtLeast(root, WIDE_REM) === false;
  const [asked, setAsked] = useListQuery(read, write);
  const shown = asked === "occupancy" && !occupancy ? "inbox" : asked;

  const tabs: (LineTab & { value: HomeSection })[] = [
    { value: "inbox", name: inboxName },
    { value: "projects", name: t("projects"), count: projectCount },
    ...(occupancy ? [{ value: "occupancy" as const, name: t("occupancy.tab") }] : []),
  ];

  return (
    <Tabs.Root
      ref={root}
      value={shown}
      onValueChange={(section) => setAsked(section as HomeSection)}
      className="@container/home flex min-w-0 flex-col gap-6"
    >
      <div className="flex flex-col gap-4 @3xl/home:gap-0">
        <div className="@3xl/home:hidden">
          <LineTabPanels label={t("title")} tabs={tabs} />
        </div>
        <div className="flex flex-col @3xl/home:flex-row @3xl/home:flex-wrap @3xl/home:items-start @3xl/home:gap-6">
          <div className="flex min-w-0 flex-col @3xl/home:flex-[2_1_min(35rem,100%)] @3xl/home:gap-6">
            <Section section="inbox" tabbed={tabbed}>
              {inbox}
            </Section>
            <Section section="projects" tabbed={tabbed}>
              {projects}
            </Section>
          </div>
          {occupancy && (
            <Section section="occupancy" tabbed={tabbed} className="@3xl/home:flex-[1_1_18.75rem]">
              {occupancy}
            </Section>
          )}
        </div>
      </div>
    </Tabs.Root>
  );
}

/** A section's card: its tab's panel while there are tabs, or just the card, which names itself. */
function Section({
  section,
  tabbed,
  className,
  children,
}: {
  section: HomeSection;
  tabbed: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tabs.Content
      value={section}
      forceMount
      {...(!tabbed && { role: undefined, "aria-labelledby": undefined, tabIndex: undefined })}
      className={cn("min-w-0 data-[state=inactive]:@max-3xl/home:hidden", className)}
    >
      {children}
    </Tabs.Content>
  );
}
