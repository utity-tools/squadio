import { useTranslations } from "next-intl";

import type { ImportKind } from "@/lib/import/columns";
import { type FlowStep, IMPORT_FILES, fileStatus, stepStates } from "@/lib/import/steps";
import { cn } from "@/lib/utils";

import { ImportSteps } from "./import-steps";

type ImportRailProps = {
  /** The file being imported, and its step. */
  kind: ImportKind;
  step: FlowStep;
  /** The people file only: whether the categories file was imported just before it. */
  previousDone: boolean;
};

/**
 * One progress for both files (M-02, ADR 0017), each with its status and its three steps, an
 * imported one all ticked. Categories skipped show no steps. It is drawn once: where it stands is
 * its page's, and its steps follow its own width, a row with room and a column in a narrow rail.
 */
export function ImportRail({ kind, step, previousDone }: ImportRailProps) {
  const t = useTranslations("Import");
  return (
    <div role="group" aria-label={t("files.label")} className="@container">
      <ol className="overflow-hidden rounded-lg border">
        {IMPORT_FILES.map((file) => {
          const status = fileStatus(file, kind, step, previousDone);
          return (
            <li
              key={file}
              aria-current={file === kind ? "step" : undefined}
              className={cn(
                "flex flex-col gap-2 p-4 [&+li]:border-t",
                file === kind ? "bg-card" : "bg-subtle",
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "text-body",
                    file === kind ? "font-semibold" : "text-muted-foreground",
                  )}
                >
                  {t(`files.${file}`)}
                </span>
                <span
                  className={cn(
                    "shrink-0 text-caption",
                    status === "done" ? "text-status-ok-text" : "text-muted-foreground",
                  )}
                >
                  {t(`files.status.${status}`)}
                </span>
              </div>
              {status !== "optional" && (
                <ImportSteps file={t(`files.${file}`)} states={stepStates(status, step)} />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
