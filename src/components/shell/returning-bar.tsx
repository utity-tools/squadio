"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";

/** How far the reader goes before it counts as a direction, in px: less is a finger's tremble. */
const TURN_PX = 8;

/**
 * A page whose bar leaves as the reader goes down and comes back as soon as they go up, for a long
 * page with something stuck to its top (ADR 0020). That something steps down with
 * `group-data-bar/returning:top-(--bar-height)` while the bar is back. Until the script runs, and in
 * a window too short to spare the room, the bar scrolls away as any other.
 */
export function ReturningBar({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  const page = useRef<HTMLDivElement>(null);
  const barBox = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  const [back, setBack] = useState(false);

  useEffect(() => {
    const box = barBox.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setHeight(box.offsetHeight));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    // Where the page is, without the bounce past its ends that Safari draws.
    const place = () =>
      Math.max(
        0,
        Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight),
      );
    let last = place();
    const onScroll = () => {
      const moved = place() - last;
      // At the top the bar is in its own place.
      if ((page.current?.getBoundingClientRect().top ?? 0) >= 0) setBack(false);
      else if (Math.abs(moved) < TURN_PX) return;
      else setBack(moved < 0);
      last += moved;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      ref={page}
      data-bar={back ? "" : undefined}
      style={
        height === undefined ? undefined : ({ "--bar-height": `${height}px` } as CSSProperties)
      }
      className="group/returning flex flex-col gap-6"
    >
      <div
        ref={barBox}
        onFocus={() => {
          if ((page.current?.getBoundingClientRect().top ?? 0) < 0) setBack(true);
        }}
        // As wide as the page, over its padding, so what scrolls under it does not show beside it.
        className="top-[calc(-1*var(--bar-height,100vh))] z-popover -mx-8 -my-3 border-b border-transparent bg-background px-8 py-3 transition-[top] duration-(--duration-layout) ease-snappy group-data-bar/returning:top-0 group-data-bar/returning:border-border motion-reduce:transition-none max-sm:-mx-4 max-sm:px-4 [@media(min-height:32rem)]:sticky"
      >
        {bar}
      </div>
      {children}
    </div>
  );
}
