"use client";

import { CheckIcon, CircleCheckIcon, TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { useSummaryFormat } from "@/components/summary/summary-format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { changesByArea } from "@/lib/revisions/change-areas";
import type { Change } from "@/lib/revisions/change-check";
import { cn } from "@/lib/utils";

/** What the page sends to check and to choose a revision; `access` is the page's `?access=none`. */
export type PreviewRequest = { revisionId: string; access?: "none" };
export type ChooseRevisionRequest = PreviewRequest & { baseVersion: number };

/** The Server Actions' answers, as far as the dialog reads them. */
export type PreviewAnswer =
  | { ok: true; changes: Change[]; replaces: { id: string; name: string } | null }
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
 * «Elegir esta revisión» (docs/domain.md, "Choosing a revision"): a dialog that lists what changed
 * since the revision was made, the change check, or says nothing did, names the scenario it
 * replaces (rule i), and chooses it on confirmation. Nothing in the list blocks; a refusal is said
 * in the dialog, which stays open. Once the page shows the revision chosen, the focus goes to the
 * card's chip, or to the bar's name with the panel hidden, and a status says so. The page offers it with rate access and to whoever may
 * choose; the server checks both again.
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
        <Dialog
          open={open}
          onOpenChange={(next) => {
            // A choice on its way is not abandoned halfway: its answer closes the dialog.
            if (busy) return;
            // A choice sent before and never shown is over: only the next one moves the focus.
            if (next) pending.current = false;
            setOpen(next);
            if (!next) {
              setChecked(null);
              setRefusal(null);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button type="button" size="sm">
              <CircleCheckIcon aria-hidden="true" />
              {t("button")}
            </Button>
          </DialogTrigger>
          <DialogContent
            size="sm"
            aria-busy={busy}
            // The button it would return to goes once the revision is chosen: the chip takes it.
            onCloseAutoFocus={(event) => pending.current && event.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>{t("title", { number })}</DialogTitle>
              <DialogDescription asChild>
                <div className="flex flex-col gap-2">
                  <p>{t("description")}</p>
                  {checked?.ok && checked.replaces && (
                    <p className="text-foreground">
                      {t("replaces", { name: checked.replaces.name })}
                    </p>
                  )}
                </div>
              </DialogDescription>
            </DialogHeader>
            <ChangeList checked={checked} />
            {refusal && (
              <p key={refusal.attempt} role="alert" className="text-sm text-destructive">
                {t(`refused.${refusal.reason}`)}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                aria-disabled={busy}
                onClick={() => !busy && setOpen(false)}
                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              >
                {checked?.ok === false ? t("close") : t("cancel")}
              </Button>
              {checked?.ok !== false && (
                // Focusable while it waits, so the focus stays on it rather than leaving the dialog.
                <Button
                  type="button"
                  aria-disabled={busy || checked === null}
                  onClick={() => void confirm()}
                  className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                >
                  {busy ? t("busy") : t("confirm", { number })}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/** The change check as the dialog lists it: loading, failed, or the merge box. */
function ChangeList({ checked }: { checked: PreviewAnswer | null }) {
  const t = useTranslations("ChooseRevision");

  if (checked && !checked.ok) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t("refused.preview")}
      </p>
    );
  }
  return <MergeBox changes={checked?.changes ?? null} />;
}

/**
 * The change check as a pull request's merge box (ADR 0017): a verdict on top, then every area, a
 * check where nothing changed and a warning with what changed where something did. Nothing here
 * blocks choosing: the revision keeps the values it was made with. Until the check answers, null,
 * the box only says it is loading: the verdict then changes in the same live region, which a screen
 * reader announces, as it would not one that arrives with its text.
 */
function MergeBox({ changes }: { changes: readonly Change[] | null }) {
  const t = useTranslations("ChooseRevision.checks");
  const dialog = useTranslations("ChooseRevision");
  const line = useChangeLine();
  const changed = changes !== null && changes.length > 0;
  const Verdict = changed ? TriangleAlertIcon : CheckIcon;

  return (
    <section
      aria-label={changes ? t("label") : undefined}
      className="overflow-hidden rounded-lg border"
    >
      <div className="flex items-start gap-3 px-4 py-3">
        {changes && (
          <Verdict
            aria-hidden
            className={cn(
              "mt-0.5 size-4 shrink-0",
              changed ? "text-status-warn" : "text-status-ok",
            )}
          />
        )}
        <div className="flex min-w-0 flex-col gap-0.5">
          <p
            role="status"
            className={cn("text-sm", changes ? "font-semibold" : "text-muted-foreground")}
          >
            {changes === null
              ? dialog("loading")
              : changed
                ? t("changed", { count: changes.length })
                : t("nothing")}
          </p>
          {changed && <p className="text-[13px] text-muted-foreground">{t("keeps")}</p>}
        </div>
      </div>
      {/* role="list": Tailwind removes list-style, and Safari then drops the list's semantics. */}
      {changes && (
        <ul role="list" className="flex flex-col">
          {changesByArea(changes).map(({ area, changes: found }) => {
            const Icon = found.length > 0 ? TriangleAlertIcon : CheckIcon;
            return (
              <li key={area} className="flex gap-3 border-t px-4 py-2">
                <Icon
                  aria-hidden
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    found.length > 0 ? "text-status-warn" : "text-status-ok",
                  )}
                />
                <div className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
                  <p className="text-sm font-medium">{t(`areas.${area}`)}</p>
                  {found.length === 0 && (
                    <p className="text-[13px] text-muted-foreground">{t(`unchanged.${area}`)}</p>
                  )}
                  {found.map((change, index) => (
                    <p
                      key={`${change.kind}-${index}`}
                      className="text-[13px] text-muted-foreground"
                    >
                      {line(change)}
                    </p>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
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
