"use client";

import { type ReactNode, createContext, use, useSyncExternalStore } from "react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import {
  SIDEBAR_CHANGE_EVENT,
  type SidebarScope,
  currentSidebarState,
  defaultSidebarState,
} from "./sidebar-state";

const ScopeContext = createContext<SidebarScope>("app");

/** Tells the pieces of a sidebar which place's it is. */
export function SidebarScopeProvider({
  scope,
  children,
}: {
  scope: SidebarScope;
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
  const state = useSyncExternalStore(
    subscribe,
    () => currentSidebarState(scope),
    () => defaultSidebarState[scope],
  );
  return state === "collapsed";
}

/**
 * The name of a sidebar's icon, shown on hover and focus. Always there, so what it wraps never
 * remounts; hidden while the sidebar is open, with the name on screen.
 */
export function SidebarTip({ label, children }: { label: ReactNode; children: ReactNode }) {
  const folded = useFolded();
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" hidden={!folded}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
