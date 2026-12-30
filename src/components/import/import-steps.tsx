import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { RAIL_STEPS, type StepState } from "@/lib/import/steps";
import { cn } from "@/lib/utils";

/**
 * A file's three steps (M-02), one under another in a narrow rail and in a row with more room:
 * those done ticked, the current one ringed. A file imported has every step ticked; one still to
 * come, none.
 */
export function ImportSteps({
  file,
  states,
}: {
  /** The file's name: it tells its steps from the other file's. */
  file: string;
  states: readonly StepState[];
}) {
  const t = useTranslations("Import.steps");
  return (
    <ol
      aria-label={t("label", { file })}
      className="flex flex-col gap-2 text-small @xs:flex-row @xs:gap-x-3"
    >
      {RAIL_STEPS.map((step, index) => {
        const state = states[index] ?? "pending";
        return (
          <li
            key={step}
            aria-current={state === "current" ? "step" : undefined}
            className={cn(
              "flex items-center gap-3 @xs:gap-2",
              state === "current" ? "font-semibold text-foreground" : "text-muted-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-caption",
                state === "done" && "border-transparent tint-ok text-status-ok-text",
                state === "current" && "border-brand-solid text-brand-text",
              )}
            >
              {state === "done" ? <CheckIcon className="size-4" /> : index + 1}
            </span>
            {state === "done" ? (
              <>
                <span aria-hidden="true">{t(step)}</span>
                <span className="sr-only">{t("done", { step: t(step) })}</span>
              </>
            ) : (
              <span>{t(step)}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
