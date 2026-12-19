"use client";

import { CopyIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { useActionRequest } from "@/components/decisions/use-action-request";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";

/** What the page sends to duplicate a scenario. */
export type DuplicateRequest = { scenarioId: string; locale: string };

/** The Server Action's answer, as far as the button reads it. */
export type DuplicateAnswer = { ok: true; scenarioId: string } | { ok: false; reason: string };

/** The Server Action that duplicates a scenario; a fake in tests. */
export type SendDuplicate = (request: DuplicateRequest) => Promise<DuplicateAnswer>;

/** The refusals the button names; anything else is a duplicate that failed. */
const REFUSALS = [
  "not-found",
  "too-many",
  "no-rate-access",
  "limit",
  "signed-out",
  "signed-in",
] as const;

type Refusal = (typeof REFUSALS)[number] | "failed";

const refusalOf = (reason: string): Refusal =>
  REFUSALS.find((known) => known === reason) ?? "failed";

/**
 * Duplicating a scenario (docs/domain.md, "Duplicating a scenario"): makes a draft copy of it and
 * opens it in the editor, or keeps why it was refused, for its control to say.
 */
export function useDuplicate(send: SendDuplicate) {
  const t = useTranslations("DuplicateScenario.errors");
  const locale = useLocale();
  const router = useRouter();
  const { busy, refusal, run, refuse, forget } = useActionRequest<Refusal>();

  const duplicate = (scenarioId: string) => {
    if (busy) return;
    forget();
    run(
      () => send({ scenarioId, locale }),
      (): DuplicateAnswer => ({ ok: false, reason: "failed" }),
      (answer) => {
        if (!answer.ok) {
          refuse(refusalOf(answer.reason));
          return;
        }
        // Busy until the copy's page replaces this one, then ready: the router keeps this page,
        // with its state, and shows it again when one comes back.
        return () => router.push(`/scenarios/${answer.scenarioId}`);
      },
    );
  };

  return { busy, refusal: refusal && t(refusal.reason), duplicate, forget };
}

export type DuplicateButtonProps = {
  scenarioId: string;
  /** The scenario's name, which tells a list's buttons apart. */
  name: string;
  send: SendDuplicate;
};

/**
 * «Duplicar» in a list's row, an icon with its name kept. A refusal is said under the button, which
 * stays where it was.
 */
export function DuplicateButton({ scenarioId, name, send }: DuplicateButtonProps) {
  const t = useTranslations("DuplicateScenario");
  const { busy, refusal, duplicate } = useDuplicate(send);

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("named", { name })}
        aria-disabled={busy || undefined}
        onClick={() => duplicate(scenarioId)}
        title={t("button")}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        <CopyIcon aria-hidden="true" />
        <span className="sr-only">{t(busy ? "duplicating" : "button")}</span>
      </Button>
      {refusal && (
        <span role="alert" className="max-w-64 text-right text-small text-status-bad-text">
          {refusal}
        </span>
      )}
    </span>
  );
}
