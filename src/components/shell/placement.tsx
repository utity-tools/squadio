"use client";

import { type ReactNode, createContext, use } from "react";

/**
 * Where a piece of the shell is drawn: in the page (its trail, its card), in the sidebar from lg,
 * which folds to its icons, or, below it, in the top bar or the ☰ menu (design boards 28–30), whose
 * items are 44 px rows. The pages pass the same pieces to all, and each draws itself for its place.
 */
export type Placement = "page" | "bar" | "sidebar" | "menu";

const PlacementContext = createContext<Placement>("page");

export function ShellPlacement({ value, children }: { value: Placement; children: ReactNode }) {
  return <PlacementContext value={value}>{children}</PlacementContext>;
}

export const useShellPlacement = () => use(PlacementContext);

const CloseMenuContext = createContext(() => {});

export function CloseMenuProvider({ close, children }: { close: () => void; children: ReactNode }) {
  return <CloseMenuContext value={close}>{children}</CloseMenuContext>;
}

/** Closes the ☰ menu the piece is in, if it is in one: what it did leads to a page to read. */
export const useCloseMenu = () => use(CloseMenuContext);

/** A 44 px row of the ☰ menu (`.mitem` in the design's CSS), for links and buttons alike. */
export const menuItemClass =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-body text-foreground transition-colors duration-(--duration-fast) hover:bg-accent [&[aria-current]]:bg-selected [&[aria-current]]:font-semibold [&[aria-current]]:text-selected-foreground motion-reduce:transition-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground [&[aria-current]_svg]:text-selected-foreground";

/**
 * What went wrong with a piece at the sidebar's foot, floating beside it: folded, a rail has no
 * room for a sentence, and the sidebar scrolls.
 */
export const sidebarAlertClass =
  "fixed start-60 bottom-4 z-popover w-64 rounded-md border bg-popover p-2 text-body text-status-bad-text shadow-md sidebar-folded:start-16";
