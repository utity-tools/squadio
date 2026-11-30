import { useTranslations } from "next-intl";

import type { ImportKind } from "@/lib/import/columns";
import { cn } from "@/lib/utils";

import { type ImportStep, ImportSteps } from "./import-steps";

const FILES = ["categories", "people"] as const satisfies readonly ImportKind[];

type ImportRailProps = {
  /** The file being imported, and its step. */
  kind: ImportKind;
  step: ImportStep;
  /** The people file only: whether the categories file was imported just before it. */
  previousDone: boolean;
};

/**
 * One progress for both files (ADR 0017): each with its status and its steps, an imported one all
 * ticked, so the reader sees how much is done. Categories skipped show no steps.
 */
export function ImportRail({ kind, step, previousDone }: ImportRailProps) {
  const t = useTranslations("Import.files");
  const at = FILES.indexOf(kind);
  const statusOf = (index: number) => {
    if (index > at) return "later";
    if (index < at) return previousDone ? "done" : "optional";
    return step === "import" ? "done" : "current";
  };
  return (
    <div role="group" aria-label={t("label")}>
      <ol className="grid overflow-hidden rounded-[12px] border md:grid-cols-2">
        {FILES.map((file, index) => {
          const status = statusOf(index);
          const isCurrent = index === at;
          return (
            <li
              key={file}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex flex-col gap-2 px-4 py-3 [&+li]:border-t md:[&+li]:border-t-0 md:[&+li]:border-l",
                isCurrent ? "bg-card" : "bg-muted/50",
              )}
            >
              <div className="flex items-center justify-between gap-2.5">
                <span
                  className={cn("text-body", isCurrent ? "font-semibold" : "text-muted-foreground")}
                >
                  {t(file)}
                </span>
                <span
                  className={cn(
                    "text-caption",
                    status === "done" ? "text-status-ok-text" : "text-muted-foreground",
                  )}
                >
                  {t(`status.${status}`)}
                </span>
              </div>
              {status !== "optional" && (
                <ImportSteps
                  file={t(file)}
                  current={status === "done" ? "finished" : status === "later" ? "pending" : step}
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
