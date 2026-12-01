"use client";

import { type ReactNode, useId } from "react";

import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

// The patterns «En diseño», until a slice of the redesign builds them in components/ui.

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
