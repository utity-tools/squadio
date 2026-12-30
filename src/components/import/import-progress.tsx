import { useTranslations } from "next-intl";

import type { ImportKind } from "@/lib/import/columns";
import { type FlowStep, IMPORT_FILES, fileStatus } from "@/lib/import/steps";
import { cn } from "@/lib/utils";

import { ImportSteps } from "./import-steps";

type ImportProgressProps = {
  /** The file being imported, and its step. */
  kind: ImportKind;
  step: FlowStep;
  /** How many rows each file already imported wrote. */
  imported: Partial<Record<ImportKind, number>>;
};

/**
 * One progress for both files (M-02, ADR 0017), over the file's own content at every width: each
 * file's state above its name and, for the one under way alone, its steps beside them. An imported
 * file says what it brought. With room the files stand side by side, else one under another.
 */
export function ImportProgress({ kind, step, imported }: ImportProgressProps) {
  const t = useTranslations("Import");
  return (
    <div role="group" aria-label={t("files.label")} className="@container">
      <ol className="grid overflow-hidden rounded-lg border @xl:grid-cols-2">
        {IMPORT_FILES.map((file) => {
          const status = fileStatus(file, kind, step, imported.categories !== undefined);
          const current = status === "current" && step !== "import" ? step : null;
          return (
            <li
              key={file}
              aria-current={file === kind ? "step" : undefined}
              className={cn(
                "flex items-center justify-between gap-3 px-4 py-3 [&+li]:border-t @xl:[&+li]:border-s @xl:[&+li]:border-t-0",
                file === kind ? "bg-card" : "bg-subtle",
              )}
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <p
                  className={cn(
                    "text-caption",
                    status === "done" ? "text-status-ok-text" : "text-muted-foreground",
                  )}
                >
                  {current
                    ? t.rich("files.current", {
                        step: t(`steps.${current}`),
                        now: (chunks) => <span className="text-foreground">{chunks}</span>,
                      })
                    : status === "done"
                      ? t(`files.imported.${file}`, { count: imported[file] ?? 0 })
                      : t(`files.${status === "optional" ? "optional" : "later"}`)}
                </p>
                <p
                  className={cn(
                    "text-body",
                    file === kind ? "font-semibold" : "text-muted-foreground",
                  )}
                >
                  {t(`files.${file}`)}
                </p>
              </div>
              {current && <ImportSteps file={t(`files.${file}`)} step={current} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
