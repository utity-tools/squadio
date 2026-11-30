"use client";

import { type ReactNode, useId } from "react";

import { Logo } from "@/components/brand/logo";
import { DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

// The patterns «En diseño», until a slice of the redesign builds them in components/ui.

// The form pattern: one anatomy for a panel and a dialog. The title and what it does, the fields
// (which scroll), and a footer that stays, Cancel first and the one primary last.

type FormProps = {
  title: string;
  description?: string;
  closeLabel: string;
  footer: ReactNode;
  children: ReactNode;
};

/** The first field takes the focus, not the close button that comes before it. */
function focusFirstField(event: Event) {
  const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(
    "input, select, textarea",
  );
  if (!field) return;
  event.preventDefault();
  field.focus();
}

/** A long form: a side panel, the whole window on a phone. */
export function FormSheet({ title, description, closeLabel, footer, children }: FormProps) {
  return (
    <SheetContent
      closeLabel={closeLabel}
      {...(!description && { "aria-describedby": undefined })}
      onOpenAutoFocus={focusFirstField}
      className="w-full gap-0 overflow-hidden p-0 sm:w-standalone"
    >
      <div className="flex flex-col gap-1 border-b px-4 py-4 pe-14">
        <SheetTitle className="text-title">{title}</SheetTitle>
        {description && <SheetDescription>{description}</SheetDescription>}
      </div>
      <FormBody className="flex-1">{children}</FormBody>
      <FormFooter>{footer}</FormFooter>
    </SheetContent>
  );
}

/** A short form: up to four fields. */
export function FormDialog({
  title,
  description,
  closeLabel,
  footer,
  children,
  size = "md",
}: FormProps & { size?: "md" | "lg" }) {
  return (
    <DialogContent
      size={size}
      closeLabel={closeLabel}
      {...(!description && { "aria-describedby": undefined })}
      onOpenAutoFocus={focusFirstField}
      className="flex flex-col gap-0 overflow-hidden p-0"
    >
      <div className="flex flex-col gap-1 border-b px-4 py-4 pe-14">
        <DialogTitle className="leading-normal">{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </div>
      <FormBody>{children}</FormBody>
      <FormFooter>{footer}</FormFooter>
    </DialogContent>
  );
}

function FormBody({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn("@container flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-6", className)}
    >
      {children}
    </div>
  );
}

/** Side by side at the end, or one under the other: its own width decides. */
export function FormFooter({ children }: { children: ReactNode }) {
  return (
    <div className="@container shrink-0 border-t">
      <div className="flex flex-col-reverse items-stretch gap-2 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] @md:flex-row @md:items-center @md:justify-end">
        {children}
      </div>
    </div>
  );
}

// The settings pattern: titled sections of rows in one bordered box, each row naming a setting at
// the start and holding its control at the end, or under it when the row is narrow.

export function SettingsSection({
  title,
  danger = false,
  children,
}: {
  title: ReactNode;
  danger?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="@container flex min-w-0 flex-col gap-3">
      <h3 id={id} className={cn("text-title font-semibold", danger && "text-status-bad-text")}>
        {title}
      </h3>
      <div
        className={cn(
          "divide-y rounded-lg border",
          danger && "divide-status-bad/50 border-status-bad/50",
        )}
      >
        {children}
      </div>
    </section>
  );
}

export function SettingsRow({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 px-4 py-4 @lg:flex-row @lg:items-center @lg:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-body font-semibold">{title}</p>
        {description && <p className="text-small text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-col gap-2 @lg:flex-row">{children}</div>}
    </div>
  );
}

/** A page outside the app's frame: the logo, one card and a quiet line below. Here, its drawing. */
export function Standalone({
  title,
  description,
  footer,
  children,
}: {
  title: ReactNode;
  description: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-6 rounded-lg border bg-subtle px-4 py-12">
      <Logo />
      <div className="flex w-full max-w-standalone flex-col gap-6 rounded-xl border bg-card px-6 py-8 text-card-foreground">
        <div className="flex flex-col items-center gap-2 text-center">
          <h3 className="text-page font-semibold text-balance">{title}</h3>
          <p className="text-body text-balance text-muted-foreground">{description}</p>
        </div>
        <div className="flex flex-col gap-2">{children}</div>
      </div>
      <p className="max-w-standalone text-center text-small text-muted-foreground">{footer}</p>
    </div>
  );
}
