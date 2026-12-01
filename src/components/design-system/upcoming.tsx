"use client";

import { CheckIcon, CircleAlertIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The pieces «En diseño» that the samples need. A slice of the redesign that builds one in
// components/ui takes it from here, and its sample then shows the real one.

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
