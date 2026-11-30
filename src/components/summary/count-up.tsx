"use client";

import { animate, useMotionValue, useMotionValueEvent } from "motion/react";
import { useEffect, useState } from "react";

/** --duration-count and --motion-ease (globals.css): Motion takes them as numbers. */
export const COUNT = { duration: 0.4, ease: [0.2, 0.8, 0.2, 1] } as const;

/**
 * A summary figure that counts from its last value to the new one when it changes, and swaps at
 * once with reduced motion (canvas brief, "Live recalculation"). It starts at its value, so the
 * server and the first render show the same text; screen readers hear the change from the
 * summary's live region, not the count.
 */
export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const current = useMotionValue(value);
  const [shown, setShown] = useState(value);
  useMotionValueEvent(current, "change", setShown);

  useEffect(() => {
    if (current.get() === value) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.jump(value);
      return;
    }
    const controls = animate(current, value, COUNT);
    return () => controls.stop();
  }, [current, value]);

  return format(shown);
}
