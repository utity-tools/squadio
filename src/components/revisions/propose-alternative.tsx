"use client";

import { ArrowRightIcon, GitBranchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useRouter } from "@/i18n/navigation";

/** What the page sends to propose an alternative. */
export type ProposalRequest = { revisionId: string; locale: string };

/** The Server Action's answer, as far as the button reads it. */
export type ProposalAnswer = { ok: true; scenarioId: string } | { ok: false; reason: string };

/** The Server Action that derives an alternative; a fake in tests. */
export type SendProposal = (request: ProposalRequest) => Promise<ProposalAnswer>;

/** The refusals the dialog names; anything else is a proposal that failed. */
const REFUSALS = [
  "not-found",
  "too-many",
  "no-rate-access",
  "template",
  "limit",
  "signed-out",
  "signed-in",
] as const;

type Refusal = (typeof REFUSALS)[number] | "failed";

const refusalOf = (reason: string): Refusal =>
  REFUSALS.find((known) => known === reason) ?? "failed";

export type ProposeAlternativeProps = {
  revisionId: string;
  send: SendProposal;
  /** The revision it starts from: its scenario's name as stored, and its number. */
  source: { scenarioName: string; number: number };
  /** The name the alternative would have now; the server names it again when it writes. */
  name: string;
  /**
   * Whether the revision is the one its project's chosen scenario points at, so the alternative
   * will wait under «Por decidir» (docs/domain.md, "Waiting alternative").
   */
  waits: boolean;
};

/**
 * «Proponer alternativa» (docs/domain.md, "Derived alternative", and the design system's D-06):
 * asks first, saying what it makes, from which revision, and whether it will wait under «Por
 * decidir»; confirmed, it makes a new draft of the revision's project from its team and extra
 * costs, and opens it in the editor. A refusal is said in the dialog, which stays open. The page
 * offers it only with rate access and to whoever edits; the server checks both again. In the bar
 * it is an icon from lg (ADR 0017).
 */
export function ProposeAlternative({
  revisionId,
  send,
  source,
  name,
  waits,
}: ProposeAlternativeProps) {
  const t = useTranslations("ProposeAlternative");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [opening, startOpening] = useTransition();
  const [refusal, setRefusal] = useState<{ reason: Refusal; attempt: number } | null>(null);
  const busy = sending || opening;

  const propose = async () => {
    if (busy) return;
    setSending(true);
    let answer: ProposalAnswer;
    try {
      answer = await send({ revisionId, locale });
    } catch {
      answer = { ok: false, reason: "failed" };
    }
    if (answer.ok) {
      const alternative = answer.scenarioId;
      // Busy until the alternative's page replaces this one, as «Duplicar» does. It closes with
      // the move, so going back finds the revision's page without it: the router keeps its state.
      startOpening(() => {
        setSending(false);
        setOpen(false);
        router.push(`/scenarios/${alternative}`);
      });
      return;
    }
    setSending(false);
    setRefusal((last) => ({
      reason: refusalOf(answer.reason),
      attempt: (last?.attempt ?? 0) + 1,
    }));
  };

  return (
    <DecisionDialog
      open={open}
      onOpenChange={(next) => {
        if (next) setRefusal(null);
        setOpen(next);
      }}
      busy={busy}
      trigger={
        <Button type="button" variant="ghost" size="sm" title={t("button")}>
          <GitBranchIcon aria-hidden="true" />
          <span className="lg:sr-only">{t("button")}</span>
        </Button>
      }
      title={t("confirm.title")}
      description={t("confirm.description")}
      refusal={
        refusal && {
          title: t("confirm.refusedTitle"),
          message: t(`errors.${refusal.reason}`),
          attempt: refusal.attempt,
        }
      }
      confirm={{
        label: t("button"),
        busyLabel: t("proposing"),
        ready: true,
        onConfirm: () => void propose(),
      }}
      cancelLabel={t("confirm.cancel")}
      closeLabel={t("confirm.close")}
    >
      <div className="flex flex-wrap items-center gap-3 rounded-lg border p-4 text-small">
        <span className="font-semibold wrap-anywhere">
          {t("confirm.source", { scenario: source.scenarioName, number: source.number })}
        </span>
        {/* The arrow goes with the name it points at, so a narrow dialog never leaves it alone. */}
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <span className="flex min-w-0 items-center gap-3">
            <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="font-semibold wrap-anywhere">{name}</span>
          </span>
          <Chip tone="alternative">{t("confirm.chip")}</Chip>
        </span>
      </div>
      <p className="text-small text-muted-foreground">
        {waits ? t("confirm.waits", { number: source.number }) : t("confirm.notChosen")}
      </p>
    </DecisionDialog>
  );
}
