"use client";

import { useSyncExternalStore } from "react";

/** Tailwind's `lg`: from here up the view's tools float over it in one column (E-08). */
const LARGE_SCREEN = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(LARGE_SCREEN);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** Whether the screen is `lg` or wider; false on the server and while hydrating. */
export function useLargeScreen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(LARGE_SCREEN).matches,
    () => false,
  );
}
