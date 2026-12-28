"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Tabs } from "radix-ui";
import { type ReactNode, useLayoutEffect, useRef } from "react";

import { useListQuery } from "@/components/ui/filter-list";
import { type LineTab, LineTabPanels } from "@/components/ui/line-tabs";
import type { HomeFigures } from "@/lib/portfolio/home";

import { HomeGlance } from "./home-glance";

const SECTIONS = ["inbox", "projects", "occupancy"] as const;
export type HomeSection = (typeof SECTIONS)[number];

type HomeSectionsProps = {
  /** The page's figures, above its sections. */
  figures: HomeFigures;
  /** What the first section is to this reader: their inbox, or what waits on the organization. */
  inboxName: string;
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

/** Inicio's sections as tabs under its figures, at every width; the open one is in the URL. */
export function HomeSections({
  figures,
  inboxName,
  inbox,
  projects,
  occupancy,
}: HomeSectionsProps) {
  const t = useTranslations("Dashboard");
  const root = useRef<HTMLDivElement>(null);
  const opening = useRef<HTMLElement>(null);
  const [asked, setAsked] = useListQuery(read, write);
  const params = useSearchParams();
  const shown = asked === "occupancy" && !occupancy ? "inbox" : asked;

  const tabs: (LineTab & { value: HomeSection; panel: ReactNode })[] = [
    {
      value: "inbox",
      name: inboxName,
      // Without rate access the section is one group, whose count its hidden title would say.
      count: figures.money ? undefined : figures.deciding,
      panel: inbox,
    },
    { value: "projects", name: t("projects"), count: figures.projects, panel: projects },
    ...(occupancy
      ? [{ value: "occupancy" as const, name: t("occupancy.tab"), panel: occupancy }]
      : []),
  ];

  /** Opens a section's tab; the open one again is no step for Back to undo. */
  function choose(section: HomeSection) {
    if (section !== shown) setAsked(section);
  }

  function focusTab(section: HomeSection) {
    const at = tabs.findIndex(({ value }) => value === section);
    root.current?.querySelectorAll<HTMLElement>('[role="tab"]')[at]?.focus();
  }

  /** Gives a part the focus with its start in view: it may be taller than the screen. */
  function showPart(part: HTMLElement) {
    // It takes the focus from its figure alone, never from Tab or a click.
    part.tabIndex = -1;
    part.addEventListener("blur", () => part.removeAttribute("tabindex"), { once: true });
    part.focus({ preventScroll: true });
    part.scrollIntoView({ block: "start" });
  }

  /** Opens a section and goes to its tab, or to the part of it asked for. */
  function open(section: HomeSection, id?: string) {
    const part = id ? root.current?.querySelector<HTMLElement>(`#${id}`) : null;
    // A part takes the focus once its tab is open and it is drawn.
    if (part && section !== shown) opening.current = part;
    choose(section);
    if (!part) focusTab(section);
    else if (section === shown) showPart(part);
  }

  // Once its section is drawn.
  useLayoutEffect(() => {
    const part = opening.current;
    opening.current = null;
    if (part) showPart(part);
  });

  return (
    <Tabs.Root
      ref={root}
      value={shown}
      onValueChange={(section) => choose(section as HomeSection)}
      // The arrows only move the focus, as in the lists: Back never undoes a tab passed over.
      activationMode="manual"
      className="@container/home flex min-w-0 flex-col gap-6"
    >
      <HomeGlance
        figures={figures}
        hrefOf={(section) => write(new URLSearchParams(params), section)}
        onOpen={open}
      />
      <div className="flex flex-col gap-4">
        <LineTabPanels label={t("title")} tabs={tabs} />
        {tabs.map(({ value, panel }) => (
          <Tabs.Content
            key={value}
            value={value}
            forceMount
            className="min-w-0 data-[state=inactive]:hidden"
          >
            {panel}
          </Tabs.Content>
        ))}
      </div>
    </Tabs.Root>
  );
}
