"use client";

import { EllipsisIcon } from "lucide-react";
import type { ComponentProps, ReactNode, Ref } from "react";

import { cn } from "@/lib/utils";

import { buttonVariants } from "./button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./dropdown-menu";

/**
 * The ⋯ button (ADR 0019): one look for a thing's secondary actions on every screen. Named after
 * what it acts on, since the glyph says nothing to a screen reader. For a menu its owner lays out
 * itself, inside a `DropdownMenuTrigger asChild`; otherwise use `ActionsMenu`.
 */
export function ActionsMenuTrigger({
  label,
  className,
  ...props
}: Omit<ComponentProps<"button">, "aria-label" | "children"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        buttonVariants({ variant: "outline", size: "icon-sm" }),
        "text-muted-foreground hover:text-foreground",
        className,
      )}
      {...props}
    >
      <EllipsisIcon aria-hidden />
    </button>
  );
}

export type ActionsMenuProps = {
  /** What the menu acts on, as its button and the menu say it: «Acciones de Plan A». */
  label: string;
  /** Its items: `DropdownMenuItem`s. */
  children: ReactNode;
  /** Controlled, where something else opens it too; uncontrolled otherwise. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: ComponentProps<typeof DropdownMenuContent>["align"];
  /** The ⋯ button, which a dialog an item opened gives the focus back to. */
  triggerRef?: Ref<HTMLButtonElement>;
  className?: string;
};

/** A ⋯ button and the menu of secondary actions it opens. */
export function ActionsMenu({
  label,
  children,
  open,
  onOpenChange,
  align = "end",
  triggerRef,
  className,
}: ActionsMenuProps) {
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <ActionsMenuTrigger ref={triggerRef} label={label} className={className} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} aria-label={label} aria-labelledby={undefined}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
