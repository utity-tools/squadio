"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, type ReactNode, createContext, use, useState } from "react";

import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";

import { ROW } from "./comparison-grid";

// docs/domain.md, "What it shows first": below the heads, only the lines that change; a switch
// shows every line. The page renders every line on the server; this only hides the same ones.

const EveryLine = createContext(false);

/** The switch between the lines that change and every line, over the comparison it folds. */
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
  const state = all ? t("shown") : kept === 0 ? t("none") : t("folded", { count: same });
  return (
    <EveryLine value={all}>
      {same > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Segmented
            aria-label={t("label")}
            value={all ? "all" : "changes"}
            onValueChange={(value) => setAll(value === "all")}
          >
            <SegmentedItem value="changes">{t("changes")}</SegmentedItem>
            <SegmentedItem value="all">{t("all")}</SegmentedItem>
          </Segmented>
          <p aria-live="polite" className="text-small text-muted-foreground">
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
