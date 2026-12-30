"use client";

import type { ReactNode } from "react";

/**
 * Holds the app's own pieces: their links lead to pages the samples do not have, so a click leads
 * nowhere. It also hears the links of the menus and dialogs opened from them, which React bubbles
 * through their portals.
 */
export function Still({ children }: { children: ReactNode }) {
  return (
    <div
      className="contents"
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest("a[href]")) {
          event.preventDefault();
        }
      }}
    >
      {children}
    </div>
  );
}
