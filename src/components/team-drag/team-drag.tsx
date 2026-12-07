"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  createContext,
  use,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import type { Dragged, DropZone } from "@/lib/scenarios/drop-action";

// ADR 0008, point 1: one pointer-events layer drags people from the bench into the team and
// assignments inside it, for mouse, touch and pen alike. No HTML5 drag-and-drop: it fails with
// touch. The team decides what a drop does (`dropAction`), the same way its menus do.

/** What the team does with drops; registered by the team's editing context. */
export type DropHandler = {
  /** Whether dropping there does anything: only then is the zone highlighted. */
  accepts: (dragged: Dragged, zone: DropZone) => boolean;
  drop: (dragged: Dragged, zone: DropZone) => void;
};

type TeamDrag = {
  /** Whether anything takes drops: without it, nothing offers a grip. */
  enabled: boolean;
  /**
   * Called from a grip's pointerdown; the drag starts once the pointer has moved a little. The
   * preview is the card's copy that follows the pointer (E-06), held where it was grabbed: the
   * nearest `data-drag-source` around the grip, or the grip itself, is what was grabbed.
   */
  start: (event: ReactPointerEvent<HTMLElement>, dragged: Dragged, preview: ReactNode) => void;
  register: (handler: DropHandler) => () => void;
};

/** What changes while a drag goes on, apart from the functions above, which do not. */
type DragState = {
  /** What is being dragged, once the drag has started. */
  dragged: Dragged | null;
  /** The zone under the pointer, only when dropping there does something. */
  over: DropZone | null;
  /** Whether a zone would take what is being dragged; false while nothing is (E-06). */
  canDrop: (zone: DropZone) => boolean;
  /**
   * The place on the copy carried, at its foot, where the team says what a drop would do (E-06):
   * on what is carried, since it covers the destination. Null while nothing is dragged.
   */
  caption: HTMLElement | null;
};

const TeamDragContext = createContext<TeamDrag>({
  enabled: false,
  start: () => {},
  register: () => () => {},
});

const DragStateContext = createContext<DragState>({
  dragged: null,
  over: null,
  canDrop: () => false,
  caption: null,
});

/** Starts drags and registers the drop handler; it does not change while a drag goes on. */
export function useTeamDrag(): TeamDrag {
  return use(TeamDragContext);
}

/** What is being dragged and where it would drop, for the cards and zones that show it. */
export function useDragState(): DragState {
  return use(DragStateContext);
}

/** How far the pointer moves before a press becomes a drag, so a click stays a click. */
const THRESHOLD_PX = 4;

/**
 * The drop zone at a point: an assignment's node, or the canvas around the nodes. Only elements
 * inside a `data-drop-root` take drops; a node is marked with `data-drop-node`.
 */
export function zoneAt(x: number, y: number): DropZone | null {
  const element = document.elementFromPoint(x, y);
  // Controls on the canvas, such as the zoom buttons, are not part of it.
  if (!element?.closest("[data-drop-root]") || element.closest("[data-no-drop]")) return null;
  const id = element.closest<HTMLElement>("[data-drop-node]")?.dataset.dropNode;
  return id ? { kind: "assignment", id } : { kind: "canvas" };
}

const clamp = (share: number) => Math.min(1, Math.max(0, share));

/** Puts the copy under the pointer, at the share of its size where the card was grabbed. */
function placeGhost(
  element: HTMLElement | null,
  pointer: { x: number; y: number },
  share: { x: number; y: number },
) {
  if (!element) return;
  const x = pointer.x - share.x * element.offsetWidth;
  const y = pointer.y - share.y * element.offsetHeight;
  element.style.transform = `translate(${x}px, ${y}px)`;
}

const sameZone = (a: DropZone | null, b: DropZone | null) =>
  a?.kind === "assignment" ? b?.kind === "assignment" && a.id === b.id : a?.kind === b?.kind;

/** Gives the bench and the team one drag layer; it lives above both, in the scenario editor. */
export function TeamDragProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  /** Read at each move and at the drop, so a handler that goes away mid-drag is never called. */
  const handler = useRef<DropHandler | null>(null);
  const [drag, setDrag] = useState<{ dragged: Dragged; preview: ReactNode } | null>(null);
  const [over, setOver] = useState<DropZone | null>(null);
  const [caption, setCaption] = useState<HTMLElement | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  /** Where the pointer is, for the ghost's first frame. */
  const point = useRef({ x: 0, y: 0 });
  /** Where the card was grabbed, as a share of its width and height: the copy is held there. */
  const grab = useRef({ x: 0, y: 0 });
  /** Ends the current press or drag; set while one is under way. */
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);

  // One function for the provider's life, so registering never runs again on its own.
  const [register] = useState(() => (next: DropHandler) => {
    handler.current = next;
    setEnabled(true);
    return () => {
      if (handler.current !== next) return;
      handler.current = null;
      setEnabled(false);
      // Nothing takes the drop any more, such as after the scenario was chosen.
      stop.current?.();
    };
  });

  function start(event: ReactPointerEvent<HTMLElement>, dragged: Dragged, preview: ReactNode) {
    if (!handler.current || !event.isPrimary || event.button !== 0) return;
    // No text selection, and no scrolling or panning under the finger.
    event.preventDefault();
    event.stopPropagation();
    stop.current?.();
    const { pointerId } = event;
    const origin = { x: event.clientX, y: event.clientY };
    let started = false;
    let zone: DropZone | null = null;
    // A share, not pixels: a card on a zoomed canvas is drawn larger or smaller than its copy.
    const source = event.currentTarget.closest("[data-drag-source]") ?? event.currentTarget;
    const rect = source.getBoundingClientRect();
    grab.current = {
      x: rect.width > 0 ? clamp((origin.x - rect.left) / rect.width) : 0,
      y: rect.height > 0 ? clamp((origin.y - rect.top) / rect.height) : 0,
    };

    const place = () => placeGhost(ghost.current, point.current, grab.current);
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return;
      point.current = { x: move.clientX, y: move.clientY };
      if (!started) {
        if (Math.hypot(move.clientX - origin.x, move.clientY - origin.y) < THRESHOLD_PX) return;
        started = true;
        setDrag({ dragged, preview });
      }
      place();
      const at = zoneAt(move.clientX, move.clientY);
      const next = at && handler.current?.accepts(dragged, at) ? at : null;
      if (!sameZone(next, zone)) {
        zone = next;
        setOver(next);
      }
    };
    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== pointerId) return;
      const target = zone;
      end();
      if (started && target) handler.current?.drop(dragged, target);
    };
    const onCancel = (cancel: PointerEvent) => {
      if (cancel.pointerId === pointerId) end();
    };
    const onKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return;
      // Before the drag starts, Escape is still the menus' and tooltips' to take.
      if (started) key.preventDefault();
      end();
    };
    const end = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("blur", end);
      stop.current = null;
      setDrag(null);
      setOver(null);
    };

    point.current = origin;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
    // Leaving the window mid-drag, the release may never come back here.
    window.addEventListener("blur", end);
    stop.current = end;
  }

  return (
    <TeamDragContext value={{ enabled, start, register }}>
      <DragStateContext
        value={{
          dragged: drag?.dragged ?? null,
          over,
          canDrop: (zone) => drag !== null && !!handler.current?.accepts(drag.dragged, zone),
          caption,
        }}
      >
        {children}
      </DragStateContext>
      {drag &&
        createPortal(
          // A copy of what is being dragged, held where it was grabbed (E-06). The drop's
          // announcement is what a screen reader hears.
          <div
            ref={(element) => {
              ghost.current = element;
              placeGhost(element, point.current, grab.current);
            }}
            aria-hidden
            inert
            data-drag-ghost=""
            className="pointer-events-none fixed top-0 left-0 z-overlay text-card-foreground"
          >
            {drag.preview}
            {/* Out of the flow, so the copy alone sets where the pointer holds it. */}
            <div ref={setCaption} className="absolute start-4 top-full -mt-3" />
          </div>,
          document.body,
        )}
    </TeamDragContext>
  );
}
