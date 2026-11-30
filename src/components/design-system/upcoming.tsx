"use client";

import { CheckIcon, ChevronDownIcon, CircleAlertIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs } from "radix-ui";
import { type ComponentProps, type ReactNode, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { controlClassName } from "@/components/ui/field";
import { cn } from "@/lib/utils";

// The pieces «En diseño» that the samples need. A slice of the redesign that builds one in
// components/ui takes it from here, and its sample then shows the real one.

const BOX =
  "grid size-4 shrink-0 appearance-none place-items-center border border-input bg-background transition-colors checked:border-brand-solid checked:bg-brand-solid disabled:cursor-not-allowed disabled:bg-muted";

/** The system's own box, the same on every device. */
export function Checkbox(props: ComponentProps<"input">) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center">
      <input type="checkbox" className={cn(BOX, "peer rounded-[0.25rem]")} {...props} />
      <CheckIcon
        aria-hidden
        strokeWidth={3}
        className="pointer-events-none absolute hidden size-3 text-brand-solid-foreground peer-checked:block"
      />
    </span>
  );
}

export function Radio(props: ComponentProps<"input">) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center">
      <input type="radio" className={cn(BOX, "peer rounded-full")} {...props} />
      <span
        aria-hidden
        className="pointer-events-none absolute hidden size-1.5 rounded-full bg-brand-solid-foreground peer-checked:block"
      />
    </span>
  );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative flex min-w-0">
      <select className={cn(controlClassName(), "appearance-none pe-9", className)} {...props} />
      <ChevronDownIcon
        aria-hidden
        className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  );
}

/** Tabs on a line: a card's or a panel's parts. The other kind is the list's, in its header. */
export function LineTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: readonly { value: string; name: string; count?: number; content: ReactNode }[];
}) {
  return (
    <Tabs.Root defaultValue={tabs[0]?.value} className="flex min-w-0 flex-col gap-4">
      <Tabs.List aria-label={label} className="flex gap-6 border-b">
        {tabs.map(({ value, name, count }) => (
          <Tabs.Trigger
            key={value}
            value={value}
            className="-mb-px flex items-center gap-1.5 border-b-2 border-transparent py-2 text-body text-muted-foreground hover:text-foreground data-[state=active]:border-foreground data-[state=active]:font-semibold data-[state=active]:text-foreground pointer-coarse:min-h-11"
          >
            {name}
            {count !== undefined && (
              <span className="min-w-5 rounded-full bg-muted px-1.5 text-center text-caption font-medium text-foreground tabular-nums">
                {count}
              </span>
            )}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map(({ value, content }) => (
        <Tabs.Content key={value} value={value}>
          {content}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

export type Said = { text: string; tone: "done" | "failed"; undo?: boolean };

/** How long a result stays, unless the mouse or the focus is on it. */
export const TOAST_MS = 6000;

/** What has just happened. It never takes the focus; a failure stays until it is closed. */
export function Toast({
  said: { text, tone, undo },
  onClose,
}: {
  said: Said;
  /** Without it the toast is a still sample: nothing announces it and nothing times it out. */
  onClose?: () => void;
}) {
  const t = useTranslations("DesignSystem.samples.components");
  const [held, setHeld] = useState(false);
  const live = onClose !== undefined;
  useEffect(() => {
    if (!onClose || held || tone === "failed") return;
    const timer = setTimeout(onClose, TOAST_MS);
    return () => clearTimeout(timer);
  }, [held, tone, onClose]);
  const Icon = tone === "done" ? CheckIcon : CircleAlertIcon;
  return (
    <div
      role={live ? (tone === "done" ? "status" : "alert") : undefined}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className={cn(
        "flex min-h-12 w-96 max-w-full items-center gap-3 rounded-lg border bg-popover py-1 ps-4 pe-2 text-body text-popover-foreground shadow-lg",
        live && "fixed end-4 bottom-4 z-overlay max-w-[calc(100vw-2rem)]",
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "size-4 shrink-0",
          tone === "done" ? "text-status-ok-text" : "text-status-bad-text",
        )}
      />
      <p className="min-w-0 flex-1">{text}</p>
      <span className="flex shrink-0 items-center">
        {(undo || tone === "failed") && (
          <Button size="sm" variant="ghost" onClick={onClose}>
            {tone === "failed" ? t("retry") : t("undo")}
          </Button>
        )}
        <Button size="icon-sm" variant="ghost" aria-label={t("close")} onClick={onClose}>
          <XIcon aria-hidden />
        </Button>
      </span>
    </div>
  );
}
