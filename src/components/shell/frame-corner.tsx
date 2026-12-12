"use client";

import { catchError } from "next/error";
import type { ReactNode } from "react";

import { SidebarTheme } from "@/components/theme/theme-switch";

import { useShellPlacement } from "./placement";

type FrameCornerProps = {
  /** The theme takes the account's place at the sidebar's foot: the ☰ menu has its own. */
  theme?: boolean;
};

function WithoutCorner({ theme }: FrameCornerProps): ReactNode {
  const placement = useShellPlacement();
  return theme && placement === "sidebar" ? <SidebarTheme /> : null;
}

/**
 * A corner of the frame that reads the request: the organization, the account. The frame is the
 * layout's, above every page's `error.tsx`, so a corner that cannot be read (the database is down)
 * would take the whole page with it: it is left out instead, and the page says what failed.
 */
export const FrameCorner = catchError(WithoutCorner);
