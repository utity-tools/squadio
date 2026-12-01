"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";

import { useScenarioStore } from "@/components/scenario/scenario-editor";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormDialogContent, FormPanel } from "@/components/ui/form-layout";
import { Select } from "@/components/ui/select";
import { UnitInput } from "@/components/ui/unit-input";
import type { Change } from "@/lib/scenarios/change";
import { type MemberForm, editFromForm, formOf, hoursText } from "@/lib/scenarios/member-form";
import { overAllocationIf } from "@/lib/scenarios/over-allocation-if";
import type { StepRejection } from "@/lib/scenarios/store";

import { DialogField, FIELD, useFieldProblem } from "./fields";
import { OverAllocationWarning } from "./over-allocation-warning";

export type EditMemberDialogProps = {
  id: string;
  name: string;
  dispatch: (change: Change) => boolean;
  /** Where the dialog renders: the team region. */
  container: HTMLElement | null;
  /** `done` is true once the edit was made; false when cancelled or nothing changed. */
  onClose: (done: boolean) => void;
};

/** The value of "an open role" in the person field: no person id is empty. */
const OPEN_ROLE = "";

/** The field a refusal of the change model is about; null for one about no field. */
function fieldOf(reason: StepRejection["reason"]): keyof MemberForm | null {
  if (
    reason === "duplicate-person" ||
    reason === "inactive-person" ||
    reason === "wrong-category"
  ) {
    return "personId";
  }
  return reason === "impossible-dates" ? "endDate" : null;
}

/** The decimal mark of a locale's numbers. */
function decimalMark(locale: string): string {
  const parts = new Intl.NumberFormat(locale).formatToParts(1.1);
  return parts.find((part) => part.type === "decimal")?.value ?? ".";
}

/**
 * "Edit…" (docs/domain.md, "Changes"): the project role, who fills the role (a person of its
 * category not on the team yet, or nobody), allocation, weekly hours and dates. The category is not
 * edited. Choosing a person writes their weekly hours in the form (rule a); choosing nobody, or the
 * person it had, writes back the seat's. They can still be changed. What changed is saved as one
 * edit; nothing changed, nothing is saved.
 */
export function EditMemberDialog({
  id,
  name,
  dispatch,
  onClose,
  container,
}: EditMemberDialogProps) {
  const t = useTranslations("TeamEditing");
  const format = useFormatter();
  const decimal = decimalMark(useLocale());
  const store = useScenarioStore();
  const { basis, history, roster } = store.getState();
  const member = history.team.find((candidate) => candidate.id === id);
  const [form, setForm] = useState<MemberForm | null>(() =>
    member ? formOf(member, decimal) : null,
  );
  const problem = useFieldProblem<keyof MemberForm>();
  const ids = {
    projectRole: useId(),
    personId: useId(),
    allocation: useId(),
    weeklyHours: useId(),
    startDate: useId(),
    endDate: useId(),
  };
  // The assignment left the team while the dialog was opening: there is nothing to edit.
  useEffect(() => {
    if (!member) onClose(false);
  }, [member, onClose]);
  if (!member || !form) return null;

  const onTeam = new Set(history.team.map((other) => other.personId));
  // Its own person stays offered even if they were deactivated or moved to another category since
  // (docs/domain.md, "Changes"); anyone else must be of its category, active and not on the team.
  const people = basis.people.filter(
    (person) =>
      person.id === member.personId ||
      (person.categoryId === member.categoryId && person.active && !onTeam.has(person.id)),
  );

  function change(patch: Partial<MemberForm>) {
    setForm((last) => last && { ...last, ...patch });
    problem.clear();
  }

  function choosePerson(value: string) {
    if (!member) return;
    const person = basis.people.find((candidate) => candidate.id === value);
    // Rule a: a new person brings their weekly hours; nobody, or the person it had, the seat's.
    const hours = person && person.id !== member.personId ? person.weeklyHours : member.weeklyHours;
    change({ personId: person?.id ?? null, weeklyHours: hoursText(hours, decimal) });
  }

  /** Shows a problem against its field, and takes the keyboard there. */
  function report(field: keyof MemberForm, message: string) {
    problem.report(field, message);
    document.getElementById(ids[field])?.focus();
  }

  function submit() {
    if (!member || !form) return;
    const result = editFromForm(member, form);
    if (!result.ok) {
      report(result.field, t(`problems.${result.problem}`, { field: result.field }));
      return;
    }
    // Nothing changed: no step, so focus goes back where the dialog came from, as on cancel.
    if (result.set === null) {
      onClose(false);
      return;
    }
    if (dispatch({ type: "edit", id, set: result.set })) {
      onClose(true);
      return;
    }
    const reason = store.getState().rejection?.reason ?? "invalid";
    problem.refused(fieldOf(reason), reason);
  }

  // The load does not depend on the role, which may still be blank.
  const preview = editFromForm(member, { ...form, projectRole: member.projectRole });
  const overAllocated = preview.ok
    ? overAllocationIf(
        { basis, roster, team: history.team },
        preview.set ? [{ type: "edit", id, set: preview.set }] : [],
        id,
      )
    : [];

  /** What every field of the form takes. */
  const field = (name: keyof MemberForm, text: string) => ({
    id: ids[name],
    label: text,
    problem: problem.alertFor(name),
  });
  const control = (name: keyof MemberForm) => ({ id: ids[name], ...problem.fieldProps(name) });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <FormDialogContent
        closeLabel={t("close")}
        container={container}
        // Focus goes where the focus manager or `onClose` sends it.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <FormPanel
          title={t("editTitle", { name })}
          description={t("editHint")}
          onSubmit={submit}
          footer={
            <>
              <Button type="button" variant="outline" onClick={() => onClose(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit">{t("editSubmit")}</Button>
            </>
          }
        >
          <DialogField {...field("projectRole", t("role"))}>
            <input
              {...control("projectRole")}
              maxLength={100}
              value={form.projectRole}
              onChange={(event) => change({ projectRole: event.target.value })}
              className={FIELD}
            />
          </DialogField>
          <DialogField {...field("personId", t("filledBy"))}>
            <Select
              {...control("personId")}
              value={form.personId ?? OPEN_ROLE}
              onChange={(event) => choosePerson(event.target.value)}
            >
              <option value={OPEN_ROLE}>{t("openRoleChoice")}</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {/* Every option shares the role's category, so it is left out. */}
                  {t("samePersonOption", {
                    name: person.name,
                    active: String(person.active),
                    percent: format.number(person.occupancy / 100, { style: "percent" }),
                  })}
                </option>
              ))}
            </Select>
          </DialogField>
          {/* Two columns in the dialog's width, one in a phone's. */}
          <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
            <DialogField {...field("allocation", t("allocation"))}>
              <UnitInput
                {...control("allocation")}
                unit="%"
                inputMode="numeric"
                value={form.allocation}
                onChange={(event) => change({ allocation: event.target.value })}
              />
            </DialogField>
            <DialogField {...field("weeklyHours", t("weeklyHours"))}>
              <UnitInput
                {...control("weeklyHours")}
                unit={t("hoursUnit")}
                value={form.weeklyHours}
                onChange={(event) => change({ weeklyHours: event.target.value })}
              />
            </DialogField>
            <DialogField {...field("startDate", t("startDate"))}>
              <input
                {...control("startDate")}
                type="date"
                value={form.startDate}
                onChange={(event) => change({ startDate: event.target.value })}
                className={FIELD}
              />
            </DialogField>
            <DialogField {...field("endDate", t("endDate"))}>
              <input
                {...control("endDate")}
                type="date"
                value={form.endDate}
                onChange={(event) => change({ endDate: event.target.value })}
                className={FIELD}
              />
            </DialogField>
          </div>
          {problem.alertFor(null)}
          <OverAllocationWarning weeks={overAllocated} />
        </FormPanel>
      </FormDialogContent>
    </Dialog>
  );
}
