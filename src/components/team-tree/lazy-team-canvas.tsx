"use client";

import { type ComponentType, useEffect, useSyncExternalStore } from "react";

import { loadTeamCanvas } from "./load-team-canvas";
import type { TeamCanvasProps } from "./team-canvas";

// Not `next/dynamic`: its Suspense boundary keeps a placeholder on screen for at least 300 ms, so
// a desk, which opens on the tree, would see its team later than with everything in one download.

type Canvas = { Loaded: ComponentType<TeamCanvasProps> | null; error: unknown };

const WAITING: Canvas = { Loaded: null, error: null };
let canvas = WAITING;
let loading = false;
const listeners = new Set<() => void>();

function settle(next: Canvas) {
  canvas = next;
  loading = false;
  listeners.forEach((listener) => listener());
}

function load() {
  if (loading || canvas.Loaded) return;
  loading = true;
  loadTeamCanvas().then(
    (Loaded) => settle({ Loaded, error: null }),
    // With nobody waiting for it, the tree asks again when it opens.
    (error: unknown) => settle(listeners.size > 0 ? { Loaded: null, error } : WAITING),
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    // Leaving after a failure forgets it, so opening the tree again tries again.
    if (canvas.error) canvas = WAITING;
  };
}

// Where the editor is likely to open on the tree, the download starts with the page's own code
// instead of waiting for React to measure the editor.
if (typeof window !== "undefined" && window.matchMedia("(min-width: 64rem)").matches) load();

/**
 * The team tree, downloaded when it is first opened: React Flow is the heaviest part of a
 * scenario, and a phone opens on the table. The placeholder tells the views it is on its way.
 */
export function TeamCanvas(props: TeamCanvasProps) {
  const { Loaded, error } = useSyncExternalStore(
    subscribe,
    () => canvas,
    () => WAITING,
  );
  useEffect(load, []);

  // The page's error screen, as for any other part of it that fails to load.
  if (error) throw error;
  return Loaded ? <Loaded {...props} /> : <div aria-hidden data-team-placeholder="" />;
}
