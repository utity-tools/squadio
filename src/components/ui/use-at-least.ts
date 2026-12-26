"use client";

import { type RefObject, useLayoutEffect, useState } from "react";

/**
 * Whether an element is at least `rem` wide, for what a container query cannot say, such as the role
 * of a panel (ADR 0019). Null on the server and until it is measured, before the first paint.
 */
export function useAtLeast(element: RefObject<HTMLElement | null>, rem: number): boolean | null {
  const [wide, setWide] = useState<boolean | null>(null);

  // Before the first paint, so a page never shows one width's controls and then the other's.
  useLayoutEffect(() => {
    const measured = element.current;
    if (!measured) return;
    const measure = () => {
      // Unrounded, as the container queries measure it: rounded, a zoomed page could be wide here
      // and narrow there.
      const { width } = measured.getBoundingClientRect();
      // A page Next.js keeps hidden has no width: it stays as it was left.
      if (width === 0) return;
      const size = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setWide(width >= rem * size);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(measured);
    return () => observer.disconnect();
  }, [element, rem]);

  return wide;
}
