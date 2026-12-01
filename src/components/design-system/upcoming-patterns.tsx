"use client";

import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";

// The patterns «En diseño», until a slice of the redesign builds them in components/ui.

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
