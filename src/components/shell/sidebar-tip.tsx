"use client";

import { type ReactNode, createContext, use, useSyncExternalStore } from "react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import {
  SIDEBAR_CHANGE_EVENT,
  type SidebarScope,
  type SidebarState,
  currentSidebarState,
  defaultSidebarState,
} from "./sidebar-state";

/** The place, or the state of a sidebar that is no place's. */
const ScopeContext = createContext<SidebarScope | SidebarState>("app");

/** Tells the pieces of a sidebar which place's it is, or, for a sample, its own state. */
export function SidebarScopeProvider({
  scope,
  children,
}: {
  scope: SidebarScope | SidebarState;
  children: ReactNode;
}) {
  return (
    <ScopeContext value={scope}>
      <TooltipProvider>{children}</TooltipProvider>
    </ScopeContext>
  );
}

function subscribe(onChange: () => void) {
  window.addEventListener(SIDEBAR_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(SIDEBAR_CHANGE_EVENT, onChange);
}

/** Whether this place's sidebar is folded; on the server, the place's default. */
export function useFolded() {
  const scope = use(ScopeContext);
  const of = (read: (place: SidebarScope) => SidebarState) =>
    scope === "expanded" || scope === "collapsed" ? scope : read(scope);
  const state = useSyncExternalStore(
    subscribe,
    () => of(currentSidebarState),
    () => of((place) => defaultSidebarState[place]),
  );
  return state === "collapsed";
}

/**
 * The name of a sidebar's icon, shown on hover and focus while it is folded: open, the name is on
 * screen, and nothing describes the icon with it twice. What it wraps never remounts.
 */
export function SidebarTip({ label, children }: { label: ReactNode; children: ReactNode }) {
  const folded = useFolded();
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      {folded && <TooltipContent side="right">{label}</TooltipContent>}
    </Tooltip>
  );
}
