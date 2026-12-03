"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { useSummaryFormat } from "@/components/summary/summary-format";
import type { RevisionMargin } from "@/lib/revisions/revision-margins";
import { cn } from "@/lib/utils";

import { ChooseRevision, type ChooseRevisionProps } from "./choose-revision";

/** What a row needs to offer «Elegir»: the page's, as the decision box takes it. */
export type RowChoice = Omit<ChooseRevisionProps, "revisionId" | "number" | "onChosen" | "variant">;

export type RevisionFiguresProps = {
  revisionId: string;
  number: number;
  /** Whether its scenario points at it: its figures then wear the brand's border. */
  chosen: boolean;
  margin: RevisionMargin;
  /** «Elegir», where the page offers it on this row. */
  choose?: RowChoice;
};

/**
 * A revision's figures in the history (docs/domain.md, "A scenario's revisions, side by side", and
 * the design system's D-07): its stored net margin, amount and % together, and its difference from
 * the revision before, signed and in the status colours, then «Elegir» where the page offers it.
 * Money: drawn only with rate access (ADR 0005). Once chosen from here, the page shows it chosen
 * and its button goes, so the focus moves to these figures and a status says so.
 */
export function RevisionFigures({
  revisionId,
  number,
  chosen,
  margin,
  choose,
}: RevisionFiguresProps) {
  const t = useTranslations("History");
  const summary = useTranslations("Summary");
  const choice = useTranslations("ChooseRevision");
  const { euros, percent, change } = useSummaryFormat();
  const self = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  // Set once a choice is made here; the page may show it chosen before or after the action answers.
  const made = useRef(false);
  const [choices, setChoices] = useState(0);

  useEffect(() => {
    if (!made.current || !chosen) return;
    made.current = false;
    self.current?.focus();
    if (status.current) status.current.textContent = choice("chosen", { number });
  }, [choices, chosen, number, choice]);

  const { netMarginCents: cents, netMarginBasisPoints: basisPoints, differenceCents } = margin;
  // Coloured as it is written, in whole euros: one that rounds to 0 € is neither good nor bad.
  const shown = differenceCents === null ? 0 : Math.round(differenceCents / 100);

  return (
    <div
      ref={self}
      tabIndex={-1}
      role="group"
      aria-label={t("figures", { number })}
      data-slot="revision-figures"
      className={cn(
        "mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-3 text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        chosen && "border-brand-solid",
      )}
    >
      <p className="sr-only" role="status" ref={status} />
      <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 text-small tabular-nums">
        {typeof cents !== "number" ? (
          <span className="font-semibold text-status-warn-text">{summary("undetermined")}</span>
        ) : (
          <span className="font-semibold whitespace-nowrap">
            {typeof basisPoints === "number"
              ? summary("amountWithPercent", {
                  amount: euros(cents),
                  percent: percent(basisPoints),
                })
              : summary("amountPercentNotApplicable", { amount: euros(cents) })}
          </span>
        )}
        {differenceCents !== null && (
          <span>
            {/* Revisions are numbered without gaps (docs/domain.md, "Retention"). */}
            <span className="sr-only">{t("difference", { number: number - 1 })} </span>
            <span
              className={cn(
                "whitespace-nowrap",
                shown > 0 && "text-status-ok-text",
                shown < 0 && "text-status-bad-text",
                shown === 0 && "text-muted-foreground",
              )}
            >
              {change(differenceCents)}
            </span>
          </span>
        )}
      </p>
      {choose && !chosen && (
        <ChooseRevision
          {...choose}
          variant="row"
          revisionId={revisionId}
          number={number}
          onChosen={() => {
            made.current = true;
            setChoices((count) => count + 1);
          }}
        />
      )}
    </div>
  );
}
