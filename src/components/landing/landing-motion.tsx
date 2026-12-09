"use client";

import { animate, useInView, useMotionValue } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

// The landing's motion (ADR 0018): one ease, panels that play when they come into view, and
// figures that count to their value. With reduced motion everything shows its end state at once.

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

/** A ref for a panel and whether it plays: in view, or always with reduced motion. */
export function usePlaying<T extends Element = HTMLDivElement>(amount = 0.4) {
  const ref = useRef<T>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { amount });
  return [ref, Boolean(reduce) || inView] as const;
}

/** A figure that counts to its value: from `from` on mount, then from its last value. */
export function Ticker({
  value,
  format,
  from = value,
  duration = 0.6,
  delay = 0,
}: {
  value: number;
  format: (value: number) => string;
  from?: number;
  duration?: number;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const current = useMotionValue(reduce ? value : from);
  const [shown, setShown] = useState(reduce ? value : from);

  useEffect(() => current.on("change", (v) => setShown(Math.round(v))), [current]);
  useEffect(() => {
    if (reduce) {
      current.jump(value);
      return;
    }
    const controls = animate(current, value, { duration, delay, ease: EASE });
    return () => controls.stop();
  }, [current, value, duration, delay, reduce]);

  return <>{format(shown)}</>;
}
