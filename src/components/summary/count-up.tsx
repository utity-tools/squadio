"use client";

import { useEffect, useRef, useState } from "react";

/** --duration-count and --motion-ease (globals.css), as numbers: a count has no CSS to run on. */
export const COUNT = { duration: 0.4, ease: [0.2, 0.8, 0.2, 1] } as const;

/** One axis of a cubic Bézier curve from 0 to 1 with these two handles. */
const bezier = (t: number, a: number, b: number) =>
  3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;

/** How far the count is, from 0 to 1, when this share of its time has gone by. */
export function eased(time: number): number {
  const [x1, y1, x2, y2] = COUNT.ease;
  // The curve gives time and progress for each `t`: halving finds the `t` of this time.
  let [low, high] = [0, 1];
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (bezier(middle, x1, x2) < time) low = middle;
    else high = middle;
  }
  return bezier(high, y1, y2);
}

/**
 * A summary figure that counts from its last value to the new one when it changes, and swaps at
 * once with reduced motion (canvas brief, "Live recalculation"). It starts at its value, so the
 * server and the first render show the same text; screen readers hear the change from the
 * summary's live region, not the count. It runs on animation frames, not on Motion: one number is
 * no reason to download a library.
 */
export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const [shown, setShown] = useState(value);
  // The figure on screen, where a new count starts when the value changes midway.
  const current = useRef(value);

  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start: number | null = null;
    let frame = requestAnimationFrame(function count(now) {
      start ??= now;
      const time = still ? 1 : Math.min((now - start) / (COUNT.duration * 1000), 1);
      current.current = time === 1 ? value : from + (value - from) * eased(time);
      setShown(current.current);
      if (time < 1) frame = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return format(shown);
}
