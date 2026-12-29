"use client";

import { useSearchParams } from "next/navigation";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useBenchSlot } from "@/components/bench/bench-slot";
import { AddToTeamButton } from "@/components/team-editing/add-to-team-button";
import { useTeamEditing } from "@/components/team-editing/team-editing";
import { TeamTable } from "@/components/team-table/team-table";
import { TeamCanvas } from "@/components/team-tree/lazy-team-canvas";
import type { LayoutNode } from "@/lib/layout/compact-layout";
import { revealRow } from "@/lib/team-table/rows";
import {
  type TeamView,
  collapsedInQuery,
  defaultView,
  queryWithCollapsed,
  queryWithView,
  viewInQuery,
} from "@/lib/team-views/query";
import type { TeamNotice } from "@/lib/scenarios/team-notices";
import type { AssignmentCard } from "@/lib/team-tree/cards";
import { treeNavigation } from "@/lib/team-tree/navigation";
import { cn } from "@/lib/utils";

import { useLargeEditor, useWideEditor } from "./editor-width";
import { TeamNotices } from "./team-notices";
import { ViewSwitch } from "./view-switch";

export type TeamViewsProps = {
  team: { id: string; reportsTo: string | null }[];
  nodes: LayoutNode[];
  cards: AssignmentCard[];
  /**
   * The team's notices (E-09), heaviest first, listed under the bar, over the view: a notice about
   * people or the period shows its assignment here.
   */
  notices?: readonly TeamNotice[];
  /** Where a missing cost, price or period is completed: only for a member who edits them. */
  projectHref?: string;
  /** Unchooses the scenario from the locked notice. */
  unchoose?: ReactNode;
};

/**
 * The two views of the team (canvas brief, "Screens"): the switch on top and only the chosen view
 * below. They share one selection, kept in memory, so the node selected in the tree is the row
 * selected in the table and the reverse. The view and the table's collapsed rows are mirrored in
 * the URL with `history.replaceState`: no new history entries and no trip to the server.
 *
 * Where the team can be edited, from `md` up (mobile is read-only), each node and row gets its
 * menu, the bar an "Add to team…" button (from `lg`, the bench's row), and the focus manager's
 * requests select the assignment a step touched and, when asked, focus it.
 */
export function TeamViews({
  team,
  nodes,
  cards,
  notices = [],
  projectHref,
  unchoose,
}: TeamViewsProps) {
  const query = useSearchParams();
  const ids = team.map(({ id }) => id);
  // The URL only seeds this state. The app router updates `useSearchParams` inside a transition,
  // so reading the view and the collapsed rows back from it would lag behind fast keys and clicks.
  const [view, setView] = useState<TeamView | null>(() => viewInQuery(query));
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() =>
    collapsedInQuery(query, ids),
  );
  const teamEditing = useTeamEditing();
  // After the move to the copy the views are drawn anew: they start from the remembered selection.
  const [selection, setSelection] = useState<string | null>(
    () => teamEditing?.memory().selected ?? null,
  );
  const wide = useWideEditor();
  const views = useRef<HTMLDivElement>(null);
  // Where the bench keeps a place for "Add to team…", while it is docked.
  const benchActions = useBenchSlot();
  // In a large editor the view's tools float in one column: the switch, then the canvas's zoom (E-08).
  const large = useLargeEditor();
  const [switchColumn, setSwitchColumn] = useState<HTMLElement | null>(null);
  const switchHeight = useHeight(view === "tree" && large ? switchColumn : null);
  // Read-only while the team is not beside the card: no menus. Focus requests still apply, since undo works there.
  const editing = wide === true ? teamEditing : null;
  const request = teamEditing?.focusRequest ?? null;
  const [handled, setHandled] = useState<number | null>(null);
  // A notice's «Ver»: the assignment it points at, focused once drawn.
  const [shown, setShown] = useState<{ id: string; nonce: number } | null>(null);
  // Without a view in the URL the width decides, which the server cannot know: until the client
  // does, a placeholder holds the place, so neither view flashes nor fails to hydrate. The width
  // decides once: zooming in or turning a tablet must not unmount the view that has focus.
  if (view === null && wide !== null) setView(defaultView(wide));
  // A focus request selects the assignment a step touched, or the top of the team; in the table,
  // the managers above it expand. Focusing it waits for the render that draws it (below).
  if (request && request.nonce !== handled) {
    setHandled(request.nonce);
    const target = "id" in request.target ? request.target.id : treeNavigation(team, nodes).root;
    if (target !== null && ids.includes(target)) {
      setSelection(target);
      if (view === "table") setCollapsed(revealRow(team, collapsed, target));
    }
  }
  // A selection the first save renamed follows the assignment to the copy; one that left the
  // team selects nothing.
  const current =
    selection !== null && !ids.includes(selection) && teamEditing
      ? teamEditing.renameOf(selection)
      : selection;
  const selected = current !== null && ids.includes(current) ? current : null;

  useEffect(() => teamEditing?.remember({ selected }), [teamEditing, selected]);

  // Focus was in the team when its node went away: the first save renamed it, or the page moved
  // to the copy and drew the team anew. It goes back to the selected assignment.
  const idsKey = ids.join();
  useEffect(() => {
    const active = document.activeElement;
    if (!teamEditing?.memory().focused || selected === null) return;
    if (active !== null && active !== document.body) return;
    return focusWhenDrawn(views.current, selected);
    // Only when the team's ids change, which is when its nodes are drawn anew.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  useEffect(() => {
    if (!request || !teamEditing) return;
    // The URL follows a row the request expanded.
    if (view === "table") writeQuery(view, collapsed);
    if (!request.move || selected === null) {
      teamEditing.focusDone(request.nonce);
      return;
    }
    // The request is done once focus moved, or gave up: marking it done earlier would end this
    // effect, and its wait for the node, too soon.
    return focusWhenDrawn(views.current, selected, () => teamEditing.focusDone(request.nonce));
    // Once per request: the selection and collapsed rows are those it just set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce]);

  /** Mirrors the state in the URL, from the URL as it is now, keeping every other parameter. */
  function writeQuery(nextView: TeamView | null, nextCollapsed: ReadonlySet<string>) {
    const { pathname, search, hash } = window.location;
    let next = new URLSearchParams(search);
    if (nextView !== null) next = new URLSearchParams(queryWithView(next, nextView));
    const written = queryWithCollapsed(next, nextCollapsed, ids);
    window.history.replaceState(null, "", `${pathname}${written}${hash}`);
  }

  function changeView(next: TeamView) {
    // The selected row must be on screen in the table: expand the managers above it.
    const nextCollapsed =
      next === "table" && selected !== null ? revealRow(team, collapsed, selected) : collapsed;
    setView(next);
    setCollapsed(nextCollapsed);
    writeQuery(next, nextCollapsed);
  }

  /** Selects an assignment a notice points at, revealing its row in the table, and focuses it. */
  function show(id: string) {
    if (!ids.includes(id)) return;
    setSelection(id);
    if (view === "table") {
      const nextCollapsed = revealRow(team, collapsed, id);
      setCollapsed(nextCollapsed);
      writeQuery(view, nextCollapsed);
    }
    setShown((last) => ({ id, nonce: (last?.nonce ?? 0) + 1 }));
  }

  useEffect(() => {
    if (shown) return focusWhenDrawn(views.current, shown.id);
  }, [shown]);

  function changeCollapsed(next: ReadonlySet<string>) {
    setCollapsed(next);
    writeQuery(viewInQuery(new URLSearchParams(window.location.search)), next);
  }

  return (
    <div ref={views} className="flex h-full flex-col">
      {/*
        One switch: in the bar, or in a large editor (`@4xl`) it floats at the top end of the view under the
        bar, hung from the bar's foot so the notices above never cover it, and the bar is left
        with the team's notices (E-09), if any. Over the tree it stacks, the canvas's zoom lined up below it;
        over the table it lies flat above the header. "Add to team…" moves to the end of the
        bench's row there: a portal keeps the editing context, which the bench is outside of.
      */}
      <ViewBar
        className={cn(
          "@4xl/editor:relative @4xl/editor:z-raised",
          notices.length === 0 && "@4xl/editor:border-0 @4xl/editor:p-0",
        )}
      >
        {/* First, so Tab goes from the notices to the switch, then into the team. */}
        <TeamNotices
          notices={notices}
          projectHref={projectHref}
          unchoose={unchoose}
          onShow={show}
        />
        <div
          ref={setSwitchColumn}
          // Its end and its top inset are the zoom's too, below it (`zoomBelowSwitch`).
          className={cn(
            "@4xl/editor:absolute @4xl/editor:end-4 @4xl/editor:top-full @4xl/editor:mt-2",
            view !== "table" && "@4xl/editor:flex @4xl/editor:flex-col @4xl/editor:items-end",
          )}
        >
          <ViewSwitch view={view} onViewChange={changeView} stacked={view !== "table"} />
        </div>
        {editing && !benchActions && <AddToTeamButton editing={editing} />}
      </ViewBar>
      {editing && benchActions && createPortal(<AddToTeamButton editing={editing} />, benchActions)}
      {view === "tree" && (
        <div data-team-view="" className="min-h-96 flex-1">
          <TeamCanvas
            team={team}
            nodes={nodes}
            cards={cards}
            selected={selected}
            onSelect={setSelection}
            editing={editing}
            zoomPlacement={large ? zoomBelowSwitch(switchHeight) : null}
          />
        </div>
      )}
      {view === "table" && (
        // Room above the header for the floating switch, so every column still fits across.
        <div data-team-view="" className="flex-1 bg-background @4xl/editor:pt-14">
          <TeamTable
            team={team}
            nodes={nodes}
            cards={cards}
            selected={selected}
            onSelect={setSelection}
            collapsed={collapsed}
            onCollapsedChange={changeCollapsed}
            editing={editing}
          />
        </div>
      )}
      {view === null && <ViewPlaceholder />}
    </div>
  );
}

/**
 * Where the canvas's zoom stands in a large editor (E-08): in the line of the switch's column (`end-4`,
 * `mt-2`), half a rem below the switch. The zoom stays in the canvas, after the team, so Tab
 * goes from the switch to the team, then to the zoom.
 */
function zoomBelowSwitch(switchHeight: number): CSSProperties {
  return { margin: 0, right: "1rem", top: `calc(0.5rem + ${switchHeight}px + 0.5rem)` };
}

/** An element's height in pixels, following it as it changes, as with the reader's font. */
function useHeight(element: HTMLElement | null): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!element) return;
    const measure = () => setHeight(element.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return height;
}

/**
 * Focuses an assignment's node or row once it is drawn: the canvas is downloaded when first opened,
 * and may draw a new node a frame late. Waits while a placeholder holds the view's place, then tries
 * for a few frames and calls `done` either way. Returns the cleanup that stops it, which calls
 * `done` too, so a request is never left behind by views that went away.
 */
function focusWhenDrawn(views: HTMLElement | null, id: string, done?: () => void) {
  let tries = 0;
  let frame = requestAnimationFrame(function focus() {
    const element = views?.querySelector<HTMLElement>(
      `[data-assignment="${CSS.escape(id)}"], [data-row="${CSS.escape(id)}"]`,
    );
    element?.focus();
    const loading = views?.querySelector("[data-team-placeholder]");
    if (!element && !loading) tries++;
    if (element || tries >= 10) done?.();
    else frame = requestAnimationFrame(focus);
  });
  return () => {
    cancelAnimationFrame(frame);
    done?.();
  };
}

/**
 * The views before the URL is known: the notices already, since they need no view, the switch's
 * place and a neutral block for either view. «Ver» waits for the views.
 */
export function TeamViewsSkeleton({
  notices = [],
  projectHref,
  unchoose,
}: Pick<TeamViewsProps, "notices" | "projectHref" | "unchoose"> = {}) {
  return (
    <div className="flex h-full flex-col">
      {/* In a large editor the switch floats over the view, and nothing holds its place. */}
      <ViewBar className={notices.length === 0 ? "@4xl/editor:hidden" : undefined}>
        <TeamNotices notices={notices} projectHref={projectHref} unchoose={unchoose} />
        <div aria-hidden className="h-8 w-44 rounded-md border @4xl/editor:hidden" />
      </ViewBar>
      <ViewPlaceholder />
    </div>
  );
}

function ViewBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      data-view-bar=""
      // Never squeezed by the view below: its notices would spill over the team.
      className={cn(
        "flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-2",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** A neutral block in the place of a view not chosen yet: it fits the tree and the table alike. */
function ViewPlaceholder() {
  return <div aria-hidden data-team-placeholder="" className="min-h-96 flex-1" />;
}
