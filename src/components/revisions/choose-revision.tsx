"use client";

import { CircleCheckIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Swap, useRevisionSide } from "@/components/decisions/choice-sides";
import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { FoldedChecks } from "@/components/decisions/folded-checks";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { changesByArea } from "@/lib/revisions/change-areas";
import type { Change } from "@/lib/revisions/change-check";
import type { ChoiceSide } from "@/lib/revisions/choice-side";

/** What the page sends to check and to choose a revision; `access` is the page's `?access=none`. */
export type PreviewRequest = { revisionId: string; access?: "none" };
export type ChooseRevisionRequest = PreviewRequest & { baseVersion: number };

/** The Server Actions' answers, as far as the dialog reads them. */
export type PreviewAnswer =
  | { ok: true; changes: Change[]; leaving: ChoiceSide | null; entering: ChoiceSide }
  | { ok: false; reason: string };
export type ChooseRevisionAnswer = { ok: true } | { ok: false; reason: string };

/** The request for a revision, with the page's `?access=none` when it has it. */
const requestFor = (revisionId: string, access?: "none"): PreviewRequest =>
  access ? { revisionId, access } : { revisionId };

/** The refusals the dialog names; anything else is a choice that failed. */
const REFUSALS = [
  "conflict",
  "no-change",
  "missing-rate",
  "empty-team",
  "no-rate-access",
  "not-found",
  "limit",
  "signed-out",
  "signed-in",
  "template",
] as const;

type Refusal = (typeof REFUSALS)[number] | "failed";

const refusalOf = (reason: string): Refusal =>
  REFUSALS.find((known) => known === reason) ?? "failed";

export type ChooseRevisionProps = {
  revisionId: string;
  number: number;
  /** The version of the revision's scenario the page shows. */
  baseVersion: number;
  /** Whether the revision is its scenario's chosen one: then only the status stays. */
  chosen: boolean;
  access?: "none";
  /**
   * Where the focus moves once the page shows the revision chosen: the first of these elements
   * that can take it, since the card's are not drawn while its panel is hidden.
   */
  focusTargetIds: readonly string[];
  /** The Server Actions; fakes in tests. */
  preview: (request: PreviewRequest) => Promise<PreviewAnswer>;
  send: (request: ChooseRevisionRequest) => Promise<ChooseRevisionAnswer>;
};

/**
 * «Elegir esta revisión» (docs/domain.md, "Choosing a revision", and the design system's D-03): a
 * dialog that shows the revision that leaves and this one, face to face with their net margins,
 * then what changed since this one was made, the change check, with what did not folded, and
 * chooses it on confirmation. Nothing in the check blocks; a refusal is said in the dialog, which
 * stays open. Once the page shows the revision chosen, the focus goes to the card's chip, or to the
 * bar's name with the panel hidden, and a status says so. The page offers it with rate access and
 * to whoever may choose; the server checks both again.
 */
export function ChooseRevision({
  revisionId,
  number,
  baseVersion,
  chosen,
  access,
  focusTargetIds,
  preview,
  send,
}: ChooseRevisionProps) {
  const t = useTranslations("ChooseRevision");
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<PreviewAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<{ reason: Refusal; attempt: number } | null>(null);
  const pending = useRef(false);
  const status = useRef<HTMLParagraphElement>(null);

  // The check is read when the dialog opens, so it is today's.
  useEffect(() => {
    if (!open) return;
    let current = true;
    preview(requestFor(revisionId, access)).then(
      (answer) => current && setChecked(answer),
      () => current && setChecked({ ok: false, reason: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [open, preview, revisionId, access]);

  // The page shows the choice made, and the dialog has closed: the focus goes to the chip that says
  // so. The page may show it before or after the action answers.
  useEffect(() => {
    if (!chosen || open || !pending.current) return;
    pending.current = false;
    // Next.js keeps the pages it leaves, hidden, with the same ids: every match is tried.
    const targets = focusTargetIds.flatMap((id) => [
      ...document.querySelectorAll<HTMLElement>(`[id="${CSS.escape(id)}"]`),
    ]);
    for (const target of targets) {
      target.focus();
      if (document.activeElement === target) break;
    }
    if (status.current) status.current.textContent = t("chosen", { number });
  }, [chosen, open, focusTargetIds, number, t]);

  const confirm = async () => {
    if (busy || !checked?.ok) return;
    setBusy(true);
    pending.current = true;
    let answer: ChooseRevisionAnswer;
    try {
      answer = await send({ ...requestFor(revisionId, access), baseVersion });
    } catch {
      answer = { ok: false, reason: "failed" };
    }
    setBusy(false);
    if (answer.ok) {
      // The next opening checks again: what this one read has just changed.
      setChecked(null);
      setOpen(false);
      return;
    }
    pending.current = false;
    setRefusal((last) => ({ reason: refusalOf(answer.reason), attempt: (last?.attempt ?? 0) + 1 }));
  };

  return (
    <>
      <p ref={status} role="status" className="sr-only" />
      {!chosen && (
        <DecisionDialog
          open={open}
          onOpenChange={(next) => {
            // A choice sent before and never shown is over: only the next one moves the focus.
            if (next) pending.current = false;
            setOpen(next);
            if (!next) {
              setChecked(null);
              setRefusal(null);
            }
          }}
          busy={busy}
          trigger={
            <Button type="button" size="sm">
              <CircleCheckIcon aria-hidden="true" />
              {t("button")}
            </Button>
          }
          title={t("title", { number })}
          description={t("description")}
          refusal={
            refusal && {
              title: t("refusedTitle"),
              message: t(`refused.${refusal.reason}`),
              attempt: refusal.attempt,
            }
          }
          confirm={
            checked?.ok === false
              ? null
              : {
                  label: t("confirm", { number }),
                  busyLabel: t("busy"),
                  ready: checked !== null,
                  onConfirm: () => void confirm(),
                }
          }
          cancelLabel={t("cancel")}
          closeLabel={t("close")}
          // The button it would return to goes once the revision is chosen: the chip takes it.
          onCloseAutoFocus={(event) => pending.current && event.preventDefault()}
        >
          <ChangeList checked={checked} />
        </DecisionDialog>
      )}
    </>
  );
}

/** The choice as the dialog shows it: loading, failed, or the two sides and the change check. */
function ChangeList({ checked }: { checked: PreviewAnswer | null }) {
  const t = useTranslations("ChooseRevision");
  const side = useRevisionSide();

  if (checked && !checked.ok) {
    return (
      <Alert tone="bad" role="alert">
        <p>{t("refused.preview")}</p>
      </Alert>
    );
  }
  return (
    <>
      {checked && (
        <Swap
          leaving={checked.leaving && side(checked.leaving)}
          entering={side(checked.entering)}
        />
      )}
      <ChangeChecks changes={checked?.changes ?? null} />
    </>
  );
}

/**
 * The change check (ADR 0017): a verdict, then the areas where something changed, each with what
 * did, and the ones where nothing did folded into one line. Nothing here blocks choosing: the
 * revision keeps the values it was made with. Until the check answers, null, the verdict only says
 * it is loading: it then changes in the same live region, which a screen reader announces, as it
 * would not one that arrives with its text.
 */
function ChangeChecks({ changes }: { changes: readonly Change[] | null }) {
  const t = useTranslations("ChooseRevision.checks");
  const dialog = useTranslations("ChooseRevision");
  const line = useChangeLine();
  const changed = changes !== null && changes.length > 0;
  const areas = changes ? changesByArea(changes) : [];

  return (
    <section aria-label={changes ? t("label") : undefined} className="flex flex-col gap-2">
      <p
        role="status"
        className={changes ? "text-body font-semibold" : "text-body text-muted-foreground"}
      >
        {changes === null
          ? dialog("loading")
          : changed
            ? t("changed", { count: changes.length })
            : t("nothing")}
      </p>
      {changes && (
        <FoldedChecks
          found={areas
            .filter(({ changes: found }) => found.length > 0)
            .map(({ area, changes: found }) => ({
              tone: "warn",
              area: t(`areas.${area}`),
              lines: found.map(line),
            }))}
          same={areas
            .filter(({ changes: found }) => found.length === 0)
            .map(({ area }) => t(`areas.${area}`))}
        />
      )}
      {changed && <p className="text-small text-muted-foreground">{t("keeps")}</p>}
    </section>
  );
}

type Rate = Extract<Change, { kind: "rate" }>["then"];
type Period = Extract<Change, { kind: "plannedPeriod" }>["then"];

/** One change as a sentence, money in euros and percentages as the summary shows them. */
function useChangeLine() {
  const t = useTranslations("ChooseRevision.change");
  const format = useFormatter();
  const money = useSummaryFormat();
  const hours = (value: number) => format.number(value, { maximumFractionDigits: 3 });
  const rate = (value: Rate) =>
    value === null
      ? t("noRate")
      : t("rateTerms", {
          cost:
            value.cost.kind === "annual"
              ? t("annual", { amount: money.euros(value.cost.fullyLoadedCents) })
              : t("perHour", { amount: money.cents(value.cost.costPerHourCents) }),
          sell: t("perHour", { amount: money.cents(value.sellRateCents) }),
        });
  const period = (value: Period) =>
    value === null
      ? t("noPeriod")
      : format.dateTimeRange(
          new Date(`${value.start}T00:00:00Z`),
          new Date(`${value.end}T00:00:00Z`),
          { dateStyle: "medium", timeZone: "UTC" },
        );
  const price = (value: number | null) => (value === null ? t("noPrice") : money.euros(value));

  return (change: Change): string => {
    switch (change.kind) {
      case "team": {
        const parts = [
          change.added > 0 && t("added", { count: change.added }),
          change.removed > 0 && t("removed", { count: change.removed }),
          change.changed > 0 && t("changed", { count: change.changed }),
        ].filter((part): part is string => typeof part === "string");
        return t("team", { summary: format.list(parts, { type: "conjunction" }) });
      }
      case "extraCosts":
        return t("extraCosts");
      case "load":
        return t(change.now ? "loadNow" : "loadThen", {
          name: change.person.name,
          weeks: change.weeks,
        });
      case "rate":
        return t("rate", {
          category: change.category.name,
          then: rate(change.then),
          now: rate(change.now),
        });
      case "pricingModel":
        return t("pricingModel", { then: t(change.then), now: t(change.now) });
      case "price":
        return t("price", { then: price(change.then), now: price(change.now) });
      case "plannedPeriod":
        return t("plannedPeriod", { then: period(change.then), now: period(change.now) });
      case "overhead":
      case "buffer":
        return t(change.kind, {
          then: money.percent(change.then),
          now: money.percent(change.now),
        });
      case "availability":
        return t("availability", {
          thenNet: hours(change.then.netAnnualHours),
          thenCalendar: hours(change.then.calendarWorkingHours),
          nowNet: hours(change.now.netAnnualHours),
          nowCalendar: hours(change.now.calendarWorkingHours),
        });
      case "rulesVersion":
        return t("rulesVersion", { then: change.then, now: change.now });
      // No default: a new kind of change fails to compile here.
    }
  };
}
