"use client";

import { useSyncExternalStore } from "react";

// The landing's motion (ADR 0018): one ease, and the visitor's preference for reduced motion, with
// which everything shows its end state at once.

export const EASE = [0.2, 0.8, 0.2, 1] as const;

const REDUCE = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Whether the visitor asks for reduced motion. The server and the first render on the client say
 * no, so hydration matches the server's HTML; the preference applies right after.
 */
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}
