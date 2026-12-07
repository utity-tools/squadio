"use client";

import {
  type Edge,
  type EdgeProps,
  type FitViewOptions,
  Handle,
  type Node,
  type NodeProps,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useStore,
} from "@xyflow/react";
import {
  GripVerticalIcon,
  ScanIcon,
  TriangleAlertIcon,
  UserIcon,
  UserRoundSearchIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  Fragment,
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { useDragState, useTeamDrag } from "@/components/team-drag/team-drag";
import { MemberMenu } from "@/components/team-editing/member-menu";
import type { TeamEditing } from "@/components/team-editing/team-editing";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useDayRange } from "@/components/format/use-day-range";
import { useOverAllocationDetail } from "@/components/team-views/over-allocation";
import { useOutsidePeriodDetail } from "@/components/team-views/period-flags";
import { type LayoutNode, NODE_HEIGHT, NODE_WIDTH } from "@/lib/layout/compact-layout";
import type { AssignmentCard } from "@/lib/team-tree/cards";
import { type Point, edgePath, teamEdges } from "@/lib/team-tree/edges";
import { type Moves, pathToRoot, treeNavigation } from "@/lib/team-tree/navigation";
import { viewportShowing } from "@/lib/team-tree/viewport";
import { cn } from "@/lib/utils";

import { useRootFontSize } from "./use-root-font-size";

type CardNode = Node<
  { card: AssignmentCard; selected: boolean; onPath: boolean; tabbable: boolean },
  "assignment"
>;
type ReportEdge = Edge<{ points: Point[]; onPath: boolean }, "report">;

export type TeamCanvasProps = {
  team: { id: string; reportsTo: string | null }[];
  nodes: LayoutNode[];
  cards: AssignmentCard[];
  /** The selected assignment, shared with the table view; null when nothing is selected. */
  selected: string | null;
  /** Called when a node is clicked or takes focus. */
  onSelect: (id: string) => void;
  /** The nodes' menus; null for a team that cannot be edited here. */
  editing?: TeamEditing | null;
};

/**
 * What a node card calls when it is clicked or focused, and where tooltips go: inside the canvas,
 * so they stay in the page's landmarks.
 */
const CanvasContext = createContext<{
  select: (id: string) => void;
  tooltips: HTMLElement | null;
  editing: TeamEditing | null;
  /** The node whose menu is open. */
  menuFor: string | null;
  setMenuFor: (id: string | null) => void;
}>({
  select: () => {},
  tooltips: null,
  editing: null,
  menuFor: null,
  setMenuFor: () => {},
});

const ARROWS: Record<string, keyof Moves> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const ZOOM_DURATION = 200;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 2;
/**
 * Fitting never zooms past 100%, so a small team keeps the card size of the layout, nor below 75%,
 * so a deep team over the docked bench stays legible and is panned rather than shrunk.
 */
const FIT_VIEW = { maxZoom: 1, minZoom: 0.75 } satisfies FitViewOptions;
/** React Flow's own zoom in and out step. */
const ZOOM_STEP = 1.2;

/**
 * The read-only team tree on a React Flow canvas: positions come from the compact layout.
 * Controlled: the selection lives with the caller, so the tree and the table can share it.
 */
export function TeamCanvas(props: TeamCanvasProps) {
  return (
    <ReactFlowProvider>
      <TooltipProvider>
        <Canvas {...props} />
      </TooltipProvider>
    </ReactFlowProvider>
  );
}

function Canvas({
  team,
  nodes: layout,
  cards,
  selected,
  onSelect,
  editing = null,
}: TeamCanvasProps) {
  const t = useTranslations("TeamTree");
  const tEditing = useTranslations("TeamEditing");
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const instructions = useId();
  const flow = useReactFlow();
  const { over } = useDragState();
  const [canvas, setCanvas] = useState<HTMLDivElement | null>(null);
  const zoomLevel = useStore((state) => state.transform[2]);
  /** The layout is in rem: the canvas is in pixels, as many to the rem as the reader's font. */
  const unit = useRootFontSize();
  /** Once someone zooms or pans, resizing the canvas no longer fits the team again. */
  const moved = useRef(false);
  const navigation = treeNavigation(team, layout);
  const tabStop = selected ?? navigation.root;
  const path = new Set(selected === null ? [] : pathToRoot(team, selected));
  const position = new Map(layout.map((node) => [node.id, node]));
  const cardOf = new Map(cards.map((card) => [card.id, card]));

  const nodes: CardNode[] = layout.map(({ id, x, y }) => ({
    id,
    type: "assignment",
    position: { x: x * unit, y: y * unit },
    width: NODE_WIDTH * unit,
    height: NODE_HEIGHT * unit,
    data: {
      card: cardOf.get(id)!,
      selected: id === selected,
      onPath: path.has(id),
      tabbable: id === tabStop,
    },
    // The card inside is the focusable element; the wrapper is only a position, and a drop zone.
    domAttributes: {
      "aria-roledescription": undefined,
      ...(editing && { "data-drop-node": id }),
    },
  }));
  const edges: ReportEdge[] = teamEdges(team, layout).map(({ id, source, target, points }) => ({
    id,
    source,
    target,
    targetHandle: position.get(target)?.inLeafColumn ? "left" : "top",
    type: "report",
    data: {
      points: points.map(([x, y]) => [x * unit, y * unit] as const),
      onPath: path.has(target),
    },
    zIndex: path.has(target) ? 1 : 0,
    // The lines repeat what the arrow keys tell; the table view is the one for screen readers.
    domAttributes: { "aria-hidden": true },
  }));

  function select(id: string) {
    onSelect(id);
    show(id);
  }

  /** Brings a node into view (canvas brief: "Focused node scrolls into view"). */
  function show(id: string) {
    const node = position.get(id);
    if (!node || !canvas) return;
    const size = { width: canvas.clientWidth, height: canvas.clientHeight };
    const viewport = viewportShowing(node, flow.getViewport(), size, unit);
    if (viewport) void flow.setViewport(viewport);
  }

  function zoom(action: "in" | "out" | "fit") {
    moved.current = action !== "fit";
    // Reduced motion: no tweens (canvas brief, "Keyboard and focus").
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const options = { duration: reduced ? 0 : ZOOM_DURATION };
    if (action === "fit") {
      void flow.fitView({ ...options, ...FIT_VIEW });
      return;
    }
    // From a focused node, zoom around it so it stays in view; otherwise around the centre.
    const focused = document.activeElement?.closest<HTMLElement>("[data-assignment]");
    const node = focused?.dataset.assignment && position.get(focused.dataset.assignment);
    if (!node) {
      void (action === "in" ? flow.zoomIn(options) : flow.zoomOut(options));
      return;
    }
    const step = action === "in" ? ZOOM_STEP : 1 / ZOOM_STEP;
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, flow.getZoom() * step));
    const centre = { x: (node.x + NODE_WIDTH / 2) * unit, y: (node.y + NODE_HEIGHT / 2) * unit };
    void flow.setCenter(centre.x, centre.y, { ...options, zoom });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // A node's menu renders elsewhere, but its keys still bubble here through React.
    if (!(event.target instanceof HTMLElement) || !canvas?.contains(event.target)) return;
    const zoomKey = ({ "+": "in", "=": "in", "-": "out", "0": "fit" } as const)[event.key];
    if (zoomKey) {
      event.preventDefault();
      zoom(zoomKey);
      return;
    }
    const target = event.target as HTMLElement;
    const id = target.closest<HTMLElement>("[data-assignment]")?.dataset.assignment;
    // Enter opens the node's menu (canvas brief, "Keyboard parity"), instead of clicking it.
    if (event.key === "Enter" && editing && id !== undefined) {
      event.preventDefault();
      setMenuFor(id);
      return;
    }
    const arrow = ARROWS[event.key];
    if (id === undefined || (arrow === undefined && event.key !== "Home")) return;
    event.preventDefault();
    const next = arrow ? navigation.moves.get(id)?.[arrow] : navigation.root;
    if (!next) return;
    canvas
      ?.querySelector<HTMLElement>(`[data-assignment="${CSS.escape(next)}"]`)
      ?.focus({ preventScroll: true });
  }

  // The reader's font changed: the team grew or shrank, and is fitted again unless moved.
  const fittedUnit = useRef(unit);
  useEffect(() => {
    if (fittedUnit.current === unit) return;
    fittedUnit.current = unit;
    if (!moved.current) void flow.fitView(FIT_VIEW);
  }, [flow, unit]);

  // Owner decision: the whole team stays in view at every width, also on the narrow screens where
  // the table is the default view and the tree is still one click away.
  useEffect(() => {
    if (!canvas) return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!moved.current) void flow.fitView(FIT_VIEW);
      });
    });
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [flow, canvas]);

  return (
    <CanvasContext value={{ select, tooltips: canvas, editing, menuFor, setMenuFor }}>
      <p id={instructions} className="sr-only">
        {t("instructions")}
        {editing && ` ${tEditing("instructions")}`}
      </p>
      <ReactFlow
        ref={setCanvas}
        aria-label={t("label")}
        aria-describedby={instructions}
        // Drops on the canvas, outside the nodes, go to the top of the team.
        data-drop-root={editing ? "" : undefined}
        className={cn(
          "h-full min-h-96",
          over?.kind === "canvas" && "outline-2 -outline-offset-2 outline-primary",
        )}
        // The cards scale with the canvas; their focus ring divides by the zoom to stay 2 px.
        style={{ "--zoom": zoomLevel } as CSSProperties}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onKeyDown={onKeyDown}
        // A click handler is also what lets React Flow pass pointer events to read-only nodes.
        onNodeClick={(_, node) => select(node.id)}
        onMoveStart={(event) => {
          if (event) moved.current = true;
        }}
        fitView
        fitViewOptions={FIT_VIEW}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        disableKeyboardA11y
        deleteKeyCode={null}
        panActivationKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        // The wheel scrolls the page, not the canvas.
        zoomOnScroll={false}
        preventScrolling={false}
        zoomOnDoubleClick={false}
      >
        <Panel position="top-right">
          <div
            role="group"
            aria-label={t("controls")}
            // Dropping on the zoom buttons is not dropping on the canvas.
            data-no-drop=""
            className="flex flex-col gap-1 rounded-md border bg-background p-1 shadow-sm"
          >
            <ControlButton label={t("zoomIn")} onClick={() => zoom("in")}>
              <ZoomInIcon aria-hidden />
            </ControlButton>
            <ControlButton label={t("zoomOut")} onClick={() => zoom("out")}>
              <ZoomOutIcon aria-hidden />
            </ControlButton>
            <ControlButton label={t("fitView")} onClick={() => zoom("fit")}>
              <ScanIcon aria-hidden />
            </ControlButton>
          </div>
        </Panel>
      </ReactFlow>
    </CanvasContext>
  );
}

function ControlButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const { tooltips } = useContext(CanvasContext);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label} onClick={onClick}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="left" container={tooltips}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/** A node card: structure and hours, never money (canvas brief, "Tree view"). */
function AssignmentNode({ data: { card, selected, onPath, tabbable } }: NodeProps<CardNode>) {
  const t = useTranslations("TeamTree");
  const format = useFormatter();
  const dayRange = useDayRange();
  const outsideDetail = useOutsidePeriodDetail();
  const tPeriod = useTranslations("PlannedPeriod");
  const overDetail = useOverAllocationDetail();
  const tOver = useTranslations("OverAllocation");
  const { select, tooltips, editing, menuFor, setMenuFor } = useContext(CanvasContext);
  const drag = useTeamDrag();
  const { dragged, over } = useDragState();
  const draggable = editing !== null && drag.enabled;
  const dropTarget = over?.kind === "assignment" && over.id === card.id;
  const dragging = dragged?.kind === "assignment" && dragged.id === card.id;
  const hours = (value: number) => format.number(value, { maximumFractionDigits: 2 });
  const person = card.person ?? t("openRole");
  const allocation = format.number(card.allocation / 100, { style: "percent" });
  const weekly = t("weeklyHours", { hours: hours(card.allocatedWeeklyHours) });
  const dates = card.dates && dayRange(card.dates.start, card.dates.end);
  const effective = t("effectiveHours", { hours: hours(card.effectiveHours) });
  /** The card's notices, in this order: the first takes the share's place, the rest are counted. */
  const notices = [
    card.missingRate && { key: "missing-rate", flag: t("missingRate") },
    card.outsidePeriod && {
      key: "outside-period",
      flag: tPeriod("outside"),
      detail: outsideDetail(card.outsidePeriod),
    },
    card.overAllocated && {
      key: "over-allocated",
      flag: tOver("flag"),
      detail: overDetail(card.overAllocated),
    },
  ].filter((notice) => !!notice);
  const PersonIcon = card.person ? UserIcon : UserRoundSearchIcon;

  return (
    <>
      <Handle
        type="target"
        id="top"
        position={Position.Top}
        isConnectable={false}
        className="invisible"
      />
      <Handle
        type="target"
        id="left"
        position={Position.Left}
        isConnectable={false}
        className="invisible"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        className="invisible"
      />
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            data-assignment={card.id}
            data-open-role={card.person ? undefined : ""}
            data-on-path={onPath ? "" : undefined}
            data-drop-target={dropTarget ? "" : undefined}
            tabIndex={tabbable ? 0 : -1}
            aria-current={selected || undefined}
            aria-haspopup={editing ? "menu" : undefined}
            aria-keyshortcuts={editing ? "Enter" : undefined}
            onFocus={() => select(card.id)}
            style={{ width: `${NODE_WIDTH}rem`, height: `${NODE_HEIGHT}rem` }}
            className={cn(
              // E-04: four rows of 1.5 rem, always in the same place, in a card of 15 by 8 rem.
              "flex cursor-pointer flex-col items-start rounded-lg border bg-card px-4 py-3 text-left text-card-foreground shadow-sm [outline-width:calc(2px/var(--zoom,1))] [outline-offset:calc(2px/var(--zoom,1))]",
              card.person === null && "border-2 border-dashed border-muted-foreground",
              onPath && "border-foreground",
              selected && "border-2 bg-accent text-accent-foreground",
              // The drop-target style of the canvas brief ("Drag from bench to canvas").
              dropTarget && "border-2 border-primary bg-primary/10",
              dragging && "border-2 border-dashed border-primary",
            )}
          >
            <span
              data-card-row="role"
              // Room for the grip and the menu, at the row's end.
              className={cn("flex h-6 w-full items-center", editing && "pe-12")}
            >
              <span className="truncate text-body font-semibold">{card.title}</span>
            </span>
            <Pause />
            <span
              data-card-row="person"
              className="flex h-6 w-full items-center gap-1.5 text-small"
            >
              <PersonIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{person}</span>
            </span>
            <Pause />
            <span
              data-card-row="category"
              className="h-6 w-full truncate text-small leading-6 text-muted-foreground"
            >
              {card.category}
            </span>
            <Pause />
            <span
              data-card-row="figures"
              className="mt-auto flex h-6 w-full items-center justify-between gap-2 text-caption"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {notices.map(({ key, flag, detail }, index) => (
                  <Fragment key={key}>
                    <span
                      {...{ [`data-${key}`]: "" }}
                      className={cn(
                        "flex min-w-0 items-center gap-1 font-medium text-status-warn-text",
                        // Only the first fits: the others are counted, and given in the tooltip.
                        index > 0 && "sr-only",
                      )}
                    >
                      <TriangleAlertIcon aria-hidden className="size-3 shrink-0 text-status-warn" />
                      <span className="truncate">{flag}</span>
                    </span>
                    <Pause />
                    {detail && (
                      <>
                        {/* The card has no room for it: the tooltip shows it. */}
                        <span className="sr-only">{detail}</span>
                        <Pause />
                      </>
                    )}
                  </Fragment>
                ))}
                {notices.length > 1 && (
                  <span aria-hidden className="shrink-0 font-medium text-status-warn-text">
                    {t("moreNotices", { count: notices.length - 1 })}
                  </span>
                )}
                {/* A notice takes the share's place: the card never grows (E-04). */}
                <span
                  className={cn(
                    "text-muted-foreground tabular-nums",
                    notices.length > 0 && "sr-only",
                  )}
                >
                  {allocation}
                </span>
                {/* No room on the card: the tooltip and screen readers have them. */}
                <Pause />
                <span className="sr-only">{weekly}</span>
                {dates && (
                  <>
                    <Pause />
                    <span className="sr-only">{dates}</span>
                  </>
                )}
              </span>
              <Pause />
              <span className="shrink-0 font-semibold whitespace-nowrap tabular-nums">
                <span aria-hidden>{t("hours", { hours: hours(card.effectiveHours) })}</span>
                <span className="sr-only">{effective}</span>
              </span>
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" container={tooltips} className="max-w-xs">
          {/* The card truncates long text: the tooltip gives it in full. */}
          <span className="block font-semibold">{card.title}</span>
          <span className="block">{person}</span>
          <span className="block">{card.category}</span>
          <span className="block">
            {[allocation, weekly, ...(dates ? [dates] : [])].join(" · ")}
          </span>
          {card.missingRate && <span className="block">{t("missingRateDetail")}</span>}
          {card.outsidePeriod && <span className="block">{outsideDetail(card.outsidePeriod)}</span>}
          {card.overAllocated && <span className="block">{overDetail(card.overAllocated)}</span>}
          <span className="block">{t("nominalHours", { hours: hours(card.nominalHours) })}</span>
        </TooltipContent>
      </Tooltip>
      {draggable && (
        // A pointer's way to move it; the keyboard's is "Move to…" (ADR 0008, point 4).
        <span
          aria-hidden
          data-drag-grip=""
          onPointerDown={(event) =>
            drag.start(event, { kind: "assignment", id: card.id }, card.title)
          }
          // Beside the menu, at the end of the role's row (E-04).
          className="nopan nodrag absolute end-10 top-3 flex size-6 cursor-grab touch-none items-center justify-center text-muted-foreground"
        >
          <GripVerticalIcon className="size-4" />
        </span>
      )}
      {editing && (
        <MemberMenu
          id={card.id}
          editing={editing}
          open={menuFor === card.id}
          onOpenChange={(open) => setMenuFor(open ? card.id : null)}
          owner={() =>
            tooltips?.querySelector<HTMLElement>(`[data-assignment="${CSS.escape(card.id)}"]`) ??
            null
          }
          trigger="button"
          onTriggerPress={() => select(card.id)}
          className="absolute end-3 top-3"
        />
      )}
    </>
  );
}

/** Separates the lines of a card for screen readers, which read it as one name. */
function Pause() {
  return <span className="sr-only">, </span>;
}

/** A report line; the path to the selected node is drawn stronger, on top. */
function ReportLine({ data }: EdgeProps<ReportEdge>) {
  if (!data) return null;
  return (
    <path
      d={edgePath(data.points)}
      fill="none"
      strokeWidth={data.onPath ? 2 : 1}
      className={data.onPath ? "stroke-foreground" : "stroke-muted-foreground"}
    />
  );
}

const nodeTypes = { assignment: AssignmentNode };
const edgeTypes = { report: ReportLine };
