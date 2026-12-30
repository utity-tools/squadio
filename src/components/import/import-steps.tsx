import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { FILE_STEPS, type FileStep, stepStates } from "@/lib/import/steps";
import { cn } from "@/lib/utils";

/**
 * The three steps of the file under way (M-02), as marks in a row: those done ticked, the current
 * one ringed. The file's state names the current one; a screen reader hears each one's name.
 */
export function ImportSteps({
  file,
  step: current,
}: {
  /** The file's name: it says whose steps they are. */
  file: string;
  step: FileStep;
}) {
  const t = useTranslations("Import.steps");
  const states = stepStates(current);
  return (
    <ol aria-label={t("label", { file })} className="flex shrink-0 gap-1.5">
      {FILE_STEPS.map((step, index) => {
        const state = states[index];
        return (
          <li key={step} aria-current={state === "current" ? "step" : undefined}>
            <span
              aria-hidden="true"
              className={cn(
                "grid size-6 place-items-center rounded-full border text-caption text-muted-foreground",
                state === "done" && "border-transparent tint-ok text-status-ok-text",
                state === "current" && "border-brand-solid font-semibold text-brand-text",
              )}
            >
              {state === "done" ? <CheckIcon className="size-4" /> : index + 1}
            </span>
            <span className="sr-only">
              {state === "done" ? t("done", { step: t(step) }) : t(step)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
