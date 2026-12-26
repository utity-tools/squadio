"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Tabs } from "radix-ui";
import { type ReactNode, useEffectEvent, useLayoutEffect, useRef } from "react";

import { useListQuery } from "@/components/ui/filter-list";
import { type LineTab, LineTabPanels } from "@/components/ui/line-tabs";
import { useAtLeast } from "@/components/ui/use-at-least";
import type { HomeFigures } from "@/lib/portfolio/home";
import { cn } from "@/lib/utils";

import { HomeGlance } from "./home-glance";

const SECTIONS = ["inbox", "projects", "occupancy"] as const;
export type HomeSection = (typeof SECTIONS)[number];

/** Tailwind's `@3xl`: from here up every section is a card in view, and there are no tabs. */
const WIDE_REM = 48;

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

/**
 * Inicio's sections, each drawn once (ADR 0019): narrow they are tabs, the open one in the URL;
 * from `@3xl` they are cards side by side, all in view.
 */
export function HomeSections({
  figures,
  inboxName,
  inbox,
  projects,
  occupancy,
}: HomeSectionsProps) {
  const t = useTranslations("Dashboard");
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLElement>(null);
  const returning = useRef<HTMLElement>(null);
  const opening = useRef<HTMLElement>(null);
  const tabbed = useAtLeast(root, WIDE_REM) === false;
  const [asked, setAsked] = useListQuery(read, write);
  const params = useSearchParams();
  const shown = asked === "occupancy" && !occupancy ? "inbox" : asked;

  const tabs: (LineTab & { value: HomeSection })[] = [
    // Without rate access the section is one group, whose count its hidden head would say.
    { value: "inbox", name: inboxName, count: figures.money ? undefined : figures.deciding },
    { value: "projects", name: t("projects"), count: figures.projects },
    ...(occupancy ? [{ value: "occupancy" as const, name: t("occupancy.tab") }] : []),
  ];

  /** Opens a section's tab; the open one again is no step for Back to undo. */
  function choose(section: HomeSection, history?: "replace") {
    if (section !== shown) setAsked(section, history);
  }

  function focusTab(section: HomeSection) {
    const at = tabs.findIndex(({ value }) => value === section);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[at]?.focus();
  }

  /** The card of a section, or a part of it, ready to take the focus. */
  function place(section: HomeSection, id?: string) {
    const card = root.current?.querySelector(`[data-section="${section}"]`)?.firstElementChild;
    const target = id ? card?.querySelector(`#${id}`) : card;
    if (!(target instanceof HTMLElement)) return null;
    // It takes the focus from its figure or its tab alone, never from Tab or a click.
    target.tabIndex = -1;
    target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
    return target;
  }

  /** Gives a part the focus with its start in view: it may be taller than the screen. */
  function showPart(part: HTMLElement) {
    part.focus({ preventScroll: true });
    part.scrollIntoView({ block: "start" });
  }

  /** Narrow, the section's tab, or the part of it asked for; wide, all in view, its card. */
  function open(section: HomeSection, id?: string) {
    const part = id ? place(section, id) : null;
    if (!tabbed) return part ? showPart(part) : place(section)?.focus();
    // A part takes the focus once its tab is open and it is drawn.
    if (part && section !== shown) opening.current = part;
    choose(section);
    if (!part) focusTab(section);
    else if (section === shown) showPart(part);
  }

  // What had the focus may not be drawn at the new width: a tab gives it to its card, and a card
  // opens its tab. By now the browser may have dropped it, so the last one is remembered.
  const keepFocus = useEffectEvent(() => {
    const last = focused.current;
    const now = document.activeElement;
    if (!last?.isConnected || (now !== document.body && now !== last)) return;
    if (!tabbed) {
      if (list.current?.contains(last)) place(shown)?.focus();
      return;
    }
    const within = last.closest<HTMLElement>("[data-section]")?.dataset.section;
    const section = SECTIONS.find((each) => each === within);
    if (!section || section === shown) return;
    choose(section, "replace");
    returning.current = last;
  });
  useLayoutEffect(() => keepFocus(), [tabbed]);

  // Once its section is drawn again.
  useLayoutEffect(() => {
    const part = opening.current;
    opening.current = null;
    if (part) showPart(part);
    const last = returning.current;
    if (!last) return;
    returning.current = null;
    last.focus();
    if (document.activeElement !== last) focusTab(shown);
  });

  return (
    <Tabs.Root
      ref={root}
      value={shown}
      onValueChange={(section) => choose(section as HomeSection)}
      // The arrows only move the focus, as in the lists: Back never undoes a tab passed over.
      activationMode="manual"
      onFocus={(event) => {
        focused.current = event.target;
      }}
      className="@container/home flex min-w-0 flex-col gap-6"
    >
      <HomeGlance
        figures={figures}
        hrefOf={(section) => write(new URLSearchParams(params), section)}
        onOpen={open}
      />
      <div className="flex flex-col gap-4 @3xl/home:gap-0">
        <div ref={list} className="@3xl/home:hidden">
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
      data-section={section}
      {...(!tabbed && { role: undefined, "aria-labelledby": undefined, tabIndex: undefined })}
      className={cn("min-w-0 data-[state=inactive]:@max-3xl/home:hidden", className)}
    >
      {children}
    </Tabs.Content>
  );
}
