"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps, FormEvent, ReactNode } from "react";

import { cn } from "@/lib/utils";

import { DialogContent } from "./dialog";
import { SheetContent } from "./sheet";

// The form pattern: one anatomy for a side panel and a dialog, which are the same primitive. The
// title and what it does, the fields (which scroll), and a footer that stays, with Cancel first
// and the one primary last.

type FormPanelProps = {
  title: ReactNode;
  description?: ReactNode;
  footer: ReactNode;
  children: ReactNode;
  /** The browser never sends it: a save that fails keeps what was typed. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
};

/**
 * The form inside a `FormSheetContent` or a `FormDialogContent`. A component that renders it keeps
 * its state there, so closing the panel forgets what was typed.
 */
export function FormPanel({ title, description, footer, children, onSubmit }: FormPanelProps) {
  return (
    <form
      noValidate
      className="flex min-h-0 grow flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.(event);
      }}
    >
      <header className="flex shrink-0 flex-col gap-1 border-b px-4 py-4 pe-14">
        <DialogPrimitive.Title className="text-title font-semibold">{title}</DialogPrimitive.Title>
        {description && (
          <DialogPrimitive.Description className="text-body text-muted-foreground">
            {description}
          </DialogPrimitive.Description>
        )}
      </header>
      <div className="@container flex min-h-0 grow flex-col gap-4 overflow-y-auto px-4 py-6">
        {children}
      </div>
      <FormFooter>{footer}</FormFooter>
    </form>
  );
}

/** Side by side at the end, as in a side panel, or one under the other in a phone's width. */
export function FormFooter({ children }: { children: ReactNode }) {
  return (
    <div className="@container shrink-0 border-t">
      <div className="flex flex-col-reverse items-stretch gap-2 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] @min-[27.25rem]:flex-row @min-[27.25rem]:items-center @min-[27.25rem]:justify-end">
        {children}
      </div>
    </div>
  );
}

type ContentProps = Omit<ComponentProps<typeof DialogContent>, "closeLabel"> & {
  closeLabel: string;
};

/** The first field takes the focus, not the close button that comes before it. */
function focusFirstField(event: Event) {
  if (event.defaultPrevented) return;
  const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(
    ":is(input, select, textarea):not([type=hidden], :disabled)",
  );
  if (!field) return;
  event.preventDefault();
  field.focus();
}

/** A long form: a side panel, the whole window on a phone. */
export function FormSheetContent({
  className,
  onOpenAutoFocus,
  ...props
}: Omit<ContentProps, "size" | "container">) {
  return (
    <SheetContent
      {...props}
      onOpenAutoFocus={(event) => {
        onOpenAutoFocus?.(event);
        focusFirstField(event);
      }}
      className={cn("w-full gap-0 overflow-hidden p-0 sm:w-standalone", className)}
    />
  );
}

/** A short form: up to four fields. */
export function FormDialogContent({ className, onOpenAutoFocus, ...props }: ContentProps) {
  return (
    <DialogContent
      {...props}
      onOpenAutoFocus={(event) => {
        onOpenAutoFocus?.(event);
        focusFirstField(event);
      }}
      className={cn("flex flex-col gap-0 overflow-hidden p-0", className)}
    />
  );
}

type FormProps = FormPanelProps & { closeLabel: string };

/** A panel and its form, when the form has no state of its own to forget. */
export function FormSheet({ closeLabel, ...form }: FormProps) {
  return (
    <FormSheetContent
      closeLabel={closeLabel}
      {...(!form.description && { "aria-describedby": undefined })}
    >
      <FormPanel {...form} />
    </FormSheetContent>
  );
}

/** A dialog and its form, when the form has no state of its own to forget. */
export function FormDialog({
  closeLabel,
  size,
  onCloseAutoFocus,
  ...form
}: FormProps & Pick<ContentProps, "size" | "onCloseAutoFocus">) {
  return (
    <FormDialogContent
      closeLabel={closeLabel}
      size={size}
      onCloseAutoFocus={onCloseAutoFocus}
      {...(!form.description && { "aria-describedby": undefined })}
    >
      <FormPanel {...form} />
    </FormDialogContent>
  );
}
