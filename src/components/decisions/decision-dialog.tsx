"use client";

import { type ComponentProps, type ReactNode, type RefObject, useRef } from "react";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// The design system's D-03 and D-04: one confirmation for a decision. A question, what it swaps
// and what to know, and the verb. A refusal is said inside, and the dialog stays open; a decision
// on its way cannot be closed, so its answer is never abandoned halfway.

/** A refusal to say, with a count, so saying the same one again is heard again. */
export type Refusal = { title: string; message: string; attempt: number };

export type DecisionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The decision is on its way: nothing closes the dialog and the verb says so. */
  busy: boolean;
  /** What opens it; none where something else does, a menu's item. */
  trigger?: ReactNode;
  title: string;
  description: string;
  /** What the decision swaps and what to know, between the description and the verb. */
  children?: ReactNode;
  refusal: Refusal | null;
  /** The verb, or null when there is nothing to confirm: then the dialog only closes. */
  confirm: {
    label: string;
    busyLabel: string;
    /** Whether it can act now; it stays focusable while it cannot, so its reason is heard. */
    ready: boolean;
    describedBy?: string;
    onConfirm: () => void;
  } | null;
  cancelLabel: string;
  closeLabel: string;
  onCloseAutoFocus?: ComponentProps<typeof DialogContent>["onCloseAutoFocus"];
  /**
   * It takes something away (D-10): an alert dialog that starts on Cancel, and the verb in red.
   */
  danger?: boolean;
  /**
   * Where a danger starts instead of Cancel: a field to fill first, which cannot act alone. Only a
   * danger takes it; any other dialog starts where Radix puts it.
   */
  initialFocus?: RefObject<HTMLElement | null>;
};

export function DecisionDialog({
  open,
  onOpenChange,
  busy,
  trigger,
  title,
  description,
  children,
  refusal,
  confirm,
  cancelLabel,
  closeLabel,
  onCloseAutoFocus,
  danger = false,
  initialFocus,
}: DecisionDialogProps) {
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      {trigger !== undefined && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        aria-busy={busy}
        onCloseAutoFocus={onCloseAutoFocus}
        {...(danger && {
          role: "alertdialog",
          // An alert dialog leaves by its buttons or Escape, never by a stray click outside.
          onInteractOutside: (event: Event) => event.preventDefault(),
          onOpenAutoFocus: (event: Event) => {
            event.preventDefault();
            (initialFocus?.current ?? cancel.current)?.focus();
          },
        })}
      >
        <DialogHeader>
          <DialogTitle className="text-start wrap-anywhere">{title}</DialogTitle>
          <DialogDescription className="text-start">{description}</DialogDescription>
        </DialogHeader>
        {children}
        {refusal && (
          <Alert key={refusal.attempt} tone="bad" role="alert">
            <AlertTitle>{refusal.title}</AlertTitle>
            <p>{refusal.message}</p>
          </Alert>
        )}
        <DialogFooter>
          <Button
            ref={cancel}
            type="button"
            variant="outline"
            aria-disabled={busy}
            onClick={() => !busy && onOpenChange(false)}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {confirm ? cancelLabel : closeLabel}
          </Button>
          {confirm && (
            // Focusable while it waits, so the focus stays on it rather than leaving the dialog.
            <Button
              type="button"
              variant={danger ? "destructive" : "default"}
              aria-disabled={busy || !confirm.ready}
              aria-describedby={confirm.describedBy}
              onClick={() => !busy && confirm.ready && confirm.onConfirm()}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            >
              {busy ? confirm.busyLabel : confirm.label}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
