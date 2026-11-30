import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

export const IMPORT_STEPS = ["upload", "columns", "review", "import"] as const;
export type ImportStep = (typeof IMPORT_STEPS)[number];

/**
 * A file's four steps (boards 10 to 12): those done ticked, the current one marked. A file already
 * imported has every step ticked (`finished`); one still to come, none (`pending`).
 */
export function ImportSteps({
  file,
  current,
}: {
  /** The file's name: it tells its steps from the other file's. */
  file: string;
  current: ImportStep | "finished" | "pending";
}) {
  const t = useTranslations("Import.steps");
  const at =
    current === "finished"
      ? IMPORT_STEPS.length
      : current === "pending"
        ? -1
        : IMPORT_STEPS.indexOf(current);
  return (
    <ol
      aria-label={t("label", { file })}
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px]"
    >
      {IMPORT_STEPS.map((step, index) => {
        const done = index < at;
        const isCurrent = index === at;
        return (
          <li
            key={step}
            aria-current={isCurrent ? "step" : undefined}
            className={cn(
              "flex items-center gap-2",
              isCurrent ? "font-semibold text-foreground" : "text-muted-foreground",
            )}
          >
            {index > 0 && <span aria-hidden="true" className="h-px w-4 bg-border" />}
            <span
              aria-hidden="true"
              className={cn(
                "flex size-5 items-center justify-center rounded-full border text-[11px]",
                isCurrent && "border-transparent bg-brand-solid text-brand-solid-foreground",
              )}
            >
              {done ? <CheckIcon className="size-3" /> : index + 1}
            </span>
            {done ? (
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
