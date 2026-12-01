"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";

import { controlClassName } from "@/components/ui/field";
import type { StepRejection } from "@/lib/scenarios/store";

/** A form field in the team's dialogs: the design system's control, sized like its buttons. */
export const FIELD = controlClassName();

/** A field for a number, right-aligned with even digits so they line up. */
export const NUMBER_FIELD = controlClassName({ numeric: true });

/** What is wrong with a dialog's form, and the field it is about. */
export type FieldProblem<Field extends string> = { field: Field | null; message: string };

/**
 * A dialog's error: which field it is about, the props that tie that field to it, and the alert
 * that says it. The page's live region is hidden behind the modal dialog, so the dialog says it
 * itself; each attempt is a new alert, so a repeated refusal is heard again.
 */
export function useFieldProblem<Field extends string>() {
  const t = useTranslations("ScenarioAnnouncer");
  const id = useId();
  const [problem, setProblem] = useState<FieldProblem<Field> | null>(null);
  const [attempt, setAttempt] = useState(0);

  const alert = problem && (
    <p key={attempt} id={id} role="alert" className="text-small text-status-bad-text">
      {problem.message}
    </p>
  );

  return {
    /** Shows `message` against `field`, or against the whole form when null. */
    report: (field: Field | null, message: string) => {
      setProblem({ field, message });
      setAttempt((last) => last + 1);
    },
    /** Shows why the store refused the change, in its own words, against `field` if it has one. */
    refused: (field: Field | null, reason: StepRejection["reason"]) => {
      setProblem({
        field,
        message: t("rejected", { action: "change", reason: t(`reasons.${reason}`) }),
      });
      setAttempt((last) => last + 1);
    },
    clear: () => setProblem(null),
    /** `aria-invalid` and `aria-describedby` for a field, while the problem is about it. */
    fieldProps: (field: Field) =>
      problem?.field === field ? { "aria-invalid": true, "aria-describedby": id } : {},
    /** The alert, for the end of a form. */
    alert,
    /** The alert while it is about `field`, to show it there; null for one about no field. */
    alertFor: (field: Field | null) => (problem?.field === field ? alert : null),
  };
}

/** A field of the team's dialogs: its label, its control and, below it, its problem. */
export function DialogField({
  id,
  label,
  problem,
  children,
}: {
  id: string;
  label: ReactNode;
  problem: ReactNode;
  children: ReactNode;
}) {
  return (
    <div data-slot="field" className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-body font-medium">
        {label}
      </label>
      {children}
      {problem}
    </div>
  );
}
