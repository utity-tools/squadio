import type { ImportKind } from "./columns";

/** The import's files, in order (ADR 0016): categories first, since people name theirs. */
export const IMPORT_FILES = ["categories", "people"] as const satisfies readonly ImportKind[];

/** Where a file's import is. `import` is the file imported: the rail shows it all done. */
export const FLOW_STEPS = ["upload", "columns", "review", "import"] as const;
export type FlowStep = (typeof FLOW_STEPS)[number];

/** The steps the rail shows for each file (M-02). */
export const RAIL_STEPS = ["upload", "columns", "review"] as const;
export type RailStep = (typeof RAIL_STEPS)[number];

/** A file on the rail: the one being imported, imported, still to come, or skipped. */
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

/** A file's three steps: those before the current one done, every one done once imported. */
export function stepStates(status: FileStatus, step: FlowStep): StepState[] {
  if (status === "done") return RAIL_STEPS.map(() => "done");
  if (status !== "current") return RAIL_STEPS.map(() => "pending");
  const at = step === "import" ? RAIL_STEPS.length : RAIL_STEPS.indexOf(step);
  return RAIL_STEPS.map((_, index) => (index < at ? "done" : index === at ? "current" : "pending"));
}

/** The current step as the phone's line says it, «paso 2 de 3»; none once the file is imported. */
export function railStep(step: FlowStep): { step: RailStep; number: number; total: number } | null {
  if (step === "import") return null;
  return { step, number: RAIL_STEPS.indexOf(step) + 1, total: RAIL_STEPS.length };
}
