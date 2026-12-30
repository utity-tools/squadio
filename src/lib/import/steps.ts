import type { ImportKind } from "./columns";

/** The import's files, in order (ADR 0016): categories first, since people name theirs. */
export const IMPORT_FILES = ["categories", "people"] as const satisfies readonly ImportKind[];

/** Where a file's import is. `import` is the file imported: its steps are all behind it. */
export const FLOW_STEPS = ["upload", "columns", "review", "import"] as const;
export type FlowStep = (typeof FLOW_STEPS)[number];

/** The steps of a file under way (M-02). */
export const FILE_STEPS = ["upload", "columns", "review"] as const satisfies readonly FlowStep[];
export type FileStep = (typeof FILE_STEPS)[number];

/** A file in the progress: the one being imported, imported, still to come, or skipped. */
export type FileStatus = "current" | "done" | "later" | "optional";
export type StepState = "done" | "current" | "pending";

/**
 * Where `file` stands while `kind` is at `step`. The categories before the people are done when
 * they were imported just before, else optional: the people file can be imported alone.
 */
export function fileStatus(
  file: ImportKind,
  kind: ImportKind,
  step: FlowStep,
  previousDone: boolean,
): FileStatus {
  const at = IMPORT_FILES.indexOf(kind);
  const index = IMPORT_FILES.indexOf(file);
  if (index > at) return "later";
  if (index < at) return previousDone ? "done" : "optional";
  return step === "import" ? "done" : "current";
}

/** The three steps of the file under way: those before the current one are done. */
export function stepStates(step: FileStep): StepState[] {
  const at = FILE_STEPS.indexOf(step);
  return FILE_STEPS.map((_, index) => (index < at ? "done" : index === at ? "current" : "pending"));
}
