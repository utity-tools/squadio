import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { PageBar } from "@/components/shell/page-bar";
import { EditorWidth } from "@/components/team-views/editor-width";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { BenchDock } from "./bench-dock";
import { EditorTabs, TeamPanel } from "./editor-tabs";

type Slots = {
  /** The page's bar: a `ScenarioBar`. */
  bar: ReactNode;
  /** People to add to the team, docked under it from `@4xl`. */
  bench?: ReactNode;
  team: ReactNode;
  summary: ReactNode;
  /**
   * Whether the rail takes a tab stop of its own, so the keyboard can scroll it: only while it
   * holds no control. The editor's card holds tabs and links, which scroll it into view.
   */
  summaryFocusable?: boolean;
};

/**
 * The editor's one bar (ADR 0019, rule 5), at every width: the app's page bar, with where the
 * scenario stands, its saving, then its actions (E-01). A named region, before the
 * page's `main`.
 */
export function ScenarioBar({
  className,
  ...bar
}: Omit<ComponentProps<typeof PageBar>, "dense" | "subtitle">) {
  return (
    <BarRegion className={className}>
      <PageBar dense {...bar} />
    </BarRegion>
  );
}

function BarRegion({ className, children }: { className?: string; children: ReactNode }) {
  const t = useTranslations("ScenarioPage");
  return (
    <section aria-label={t("details")} className={cn("border-b px-4 py-3", className)}>
      {children}
    </section>
  );
}

/** The rail's id, which the bar's toggle names as what it shows and hides (ADR 0017). */
export const SCENARIO_PANEL_ID = "scenario-panel";

/**
 * The scenario page inside the app's frame, laid out by its own width (ADR 0019): the bar, the
 * scenario's card, then its team, in that order for the keyboard at every width. Narrow, the team is
 * a tab of the card, under its line of tabs, and the page scrolls under the bar; a wide table
 * scrolls inside the team's region, not the page.
 *
 * From `@3xl` (48rem, the width from which the frame holds to the window's height) it is direction
 * A, "Ledger rail" (docs/design/canvas-brief.md): the team takes the left and the card a right rail
 * of 17.5 to 20.625rem, each scrolling in its own region, so the canvas fits the window. The rail
 * can be put away, which gives its room to the team (ADR 0017). From `@4xl` the bench docks under the
 * team, as wide as its column: only its row of filters peeks out, and it rises over the canvas when
 * asked. It follows the team in the DOM, so Tab goes from the team to the bench.
 */
export function ScenarioShell({ bar, bench, team, summary, summaryFocusable = true }: Slots) {
  const t = useTranslations("ScenarioPage");

  return (
    <EditorWidth className="@container/editor flex flex-1 flex-col md:min-h-0">
      {/*
        Over what scrolls under it, the team's own sticky parts included. In a short window, as a
        page zoomed in, it scrolls away with the rest: it would cover most of it (WCAG 2.4.11).
      */}
      <div
        data-editor-bar
        className="top-0 z-popover bg-background [@media(min-height:32rem)]:@max-3xl/editor:sticky"
      >
        {bar}
      </div>
      <EditorTabs className="group/tabs grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] @3xl/editor:min-h-0 @3xl/editor:grid-cols-[minmax(0,1fr)_clamp(17.5rem,23cqi,20.625rem)] @3xl/editor:grid-rows-[minmax(0,1fr)] rail-hidden:@3xl/editor:grid-cols-[minmax(0,1fr)_0]">
        {/*
          Focusable when it holds no control, so the keyboard can scroll the rail. Narrow, it does
          not scroll, and the extra tab stop is accepted. The ring is drawn inside, since the rail
          touches the window's edges.
        */}
        <section
          id={SCENARIO_PANEL_ID}
          aria-label={t("summary")}
          tabIndex={summaryFocusable ? 0 : undefined}
          className="p-4 group-data-[tab=team]/tabs:pb-0 focus-visible:-outline-offset-2 @3xl/editor:col-start-2 @3xl/editor:row-start-1 @3xl/editor:overflow-y-auto @3xl/editor:border-l rail-hidden:@3xl/editor:hidden"
        >
          {summary}
        </section>
        <div
          className={cn(
            "relative flex min-w-0 flex-col @3xl/editor:col-start-1 @3xl/editor:row-start-1 @3xl/editor:min-h-0",
            // The canvas keeps the room of the bench's row, which peeks out over its foot.
            bench && "@4xl/editor:pb-14",
          )}
        >
          {/* The dot grid stays lighter than any border (canvas brief, "Themes and contrast"). */}
          <TeamPanel className="min-h-96 flex-1 bg-[radial-gradient(color-mix(in_oklab,var(--border)_60%,transparent)_1px,transparent_1px)] bg-size-[1rem_1rem] data-[state=inactive]:@max-3xl/editor:hidden @3xl/editor:min-h-0 @3xl/editor:overflow-auto">
            {team}
          </TeamPanel>
          {bench && <BenchDock label={t("bench")}>{bench}</BenchDock>}
        </div>
      </EditorTabs>
    </EditorWidth>
  );
}

/**
 * The bar's controls that act beside the card's rail or on an edit: undo and redo, the status that
 * leads to the decision box, the rail's toggle. Narrow there is no rail, the box comes right under
 * the bar and the team is read-only, so they have nothing to act on.
 */
export function WideControls({ children }: { children: ReactNode }) {
  return <span className="hidden @3xl/editor:contents">{children}</span>;
}

/**
 * The shell with placeholders in the final shape, for `loading.tsx`: without a bench on a page that
 * has none, as a revision's.
 */
export function ScenarioShellSkeleton({ bench = true }: { bench?: boolean }) {
  const t = useTranslations("ScenarioPage");

  return (
    <ScenarioShell
      bar={
        <BarRegion>
          <p role="status" className="sr-only">
            {t("loading")}
          </p>
          <div aria-hidden className="flex flex-col gap-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-6 w-64" />
          </div>
        </BarRegion>
      }
      bench={
        bench && (
          <div aria-hidden className="flex items-center gap-3">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-8 w-52" />
          </div>
        )
      }
      team={
        <div aria-hidden className="flex flex-col items-center gap-6 p-8">
          <TeamCardSkeleton />
          <div className="flex gap-6">
            <TeamCardSkeleton />
            <TeamCardSkeleton />
          </div>
        </div>
      }
      summary={
        <div aria-hidden className="flex flex-col gap-3">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-2 w-full rounded-full" />
          {Array.from({ length: 8 }, (_, line) => (
            <Skeleton key={line} className="h-4 w-full" />
          ))}
        </div>
      }
    />
  );
}

/** A card of the tree on its way: its border is there already. */
function TeamCardSkeleton() {
  return (
    <div className="flex h-28 w-60 max-w-full items-start gap-3 rounded-xl border bg-card p-4">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-2.5 w-28 max-w-full rounded-full" />
        <Skeleton className="h-2 w-20 max-w-full rounded-full" />
      </div>
    </div>
  );
}
