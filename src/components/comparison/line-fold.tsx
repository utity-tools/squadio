"use client";

import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, type ReactNode, createContext, use, useId, useState } from "react";

import { cn } from "@/lib/utils";

import { ROW } from "./comparison-grid";

// docs/domain.md, "What it shows first": below the heads, only the lines that change; a filter,
// on by default, shows every line once it is off. The page renders every line on the server; this only hides the same ones.

const EveryLine = createContext(false);

/** The filter over the comparison: on, only the lines that change; off, every line. */
export function LineFold({
  same,
  kept,
  children,
}: {
  /** How many lines fold away. */
  same: number;
  /** How many lines change. */
  kept: number;
  children: ReactNode;
}) {
  const t = useTranslations("Comparison.fold");
  const [all, setAll] = useState(false);
  const stateId = useId();
  // Nothing under the heads needs its reason in sight; otherwise the filter shows its own state.
  const none = kept === 0 && !all;
  const state = all ? t("shown") : none ? t("none") : t("folded", { count: same });
  return (
    <EveryLine value={all}>
      {same > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            aria-pressed={!all}
            aria-describedby={stateId}
            onClick={() => setAll(!all)}
            // A small chip, with the room a finger needs around it, and clear of the page's bar when the
            // keyboard goes back up to it.
            className="relative inline-flex h-6 scroll-mt-(--bar-height) items-center gap-1 rounded-sm border border-input px-2 text-caption font-medium text-muted-foreground transition-colors duration-(--duration-fast) ease-snappy after:absolute hover:text-foreground aria-pressed:bg-secondary aria-pressed:text-foreground motion-reduce:transition-none pointer-coarse:after:-inset-3"
          >
            {!all && <CheckIcon aria-hidden className="size-3" />}
            {t("changes")}
          </button>
          <p
            id={stateId}
            aria-live="polite"
            className={none ? "text-small text-muted-foreground" : "sr-only"}
          >
            {state}
          </p>
        </div>
      )}
      {children}
    </EveryLine>
  );
}

/**
 * A row that folds away, unless it changes or every line is shown. It takes the table's columns
 * (ADR 0020), and writes its role out, since a browser may drop it with its `display`.
 */
export function FoldRow({
  changed,
  className,
  ...props
}: Omit<ComponentProps<"tr">, "role"> & { changed: boolean }) {
  const all = use(EveryLine);
  return <tr role="row" hidden={!changed && !all} className={cn(ROW, className)} {...props} />;
}
