"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { useScenarioStore } from "@/components/scenario/scenario-editor";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormDialogContent, FormPanel } from "@/components/ui/form-layout";
import { madridToday } from "@/lib/bench/occupancy";
import type { Change } from "@/lib/scenarios/change";
import { newMember } from "@/lib/scenarios/new-member";
import { overAllocationIf } from "@/lib/scenarios/over-allocation-if";

import { DialogField, FIELD, useFieldProblem } from "./fields";
import { type Option, OptionList } from "./option-list";
import { OverAllocationWarning } from "./over-allocation-warning";

export type AddMemberDialogProps = {
  /** The assignment the new one reports to; null for the top of the team. */
  reportsTo: string | null;
  managerName: string | null;
  dispatch: (change: Change) => boolean;
  /** Where the dialog renders: the team region. */
  container: HTMLElement | null;
  /** `done` is true once the assignment was added. */
  onClose: (done: boolean) => void;
};

/** A choice's value: `role:<category id>` for an open role, `person:<person id>` for a person. */
type Choice = `role:${string}` | `person:${string}`;

/**
 * "Add to team…" (docs/domain.md, "Changes"): a person of the bench who is not on the team yet, or
 * an open role of a category, and a project role, which starts as the category's name. The rest
 * comes from the domain's defaults: 100% for the project's span, or for the next full month in a
 * team without assignments, and the person's or Config's weekly hours. The form checks itself, in
 * the page's language, instead of the browser's validation.
 */
export function AddMemberDialog({
  reportsTo,
  managerName,
  dispatch,
  onClose,
  container,
}: AddMemberDialogProps) {
  const t = useTranslations("TeamEditing");
  const format = useFormatter();
  const store = useScenarioStore();
  const { basis, roster, history } = store.getState();
  const whoId = useId();
  const roleId = useId();
  const [choice, setChoice] = useState<Choice | "">("");
  const [role, setRole] = useState("");
  // One assignment, the same in the warning and in what is added.
  const [id] = useState(() => crypto.randomUUID());
  const [today] = useState(() => madridToday(new Date()));
  /** Once the role is typed, choosing someone else no longer replaces it. */
  const [roleTyped, setRoleTyped] = useState(false);
  const problem = useFieldProblem<"who" | "role">();

  const onTeam = new Set(history.team.map((member) => member.personId));
  const categoryName = new Map(basis.categories.map(({ id, name }) => [id, name]));
  const available = basis.people.filter((person) => person.active && !onTeam.has(person.id));

  function choose(next: Choice) {
    setChoice(next);
    problem.clear();
    if (roleTyped) return;
    const categoryId = next.startsWith("role:")
      ? next.slice("role:".length)
      : basis.people.find((person) => person.id === next.slice("person:".length))?.categoryId;
    setRole(categoryId === undefined ? "" : (categoryName.get(categoryId) ?? ""));
  }

  const memberFor = (chosen: Choice, projectRole: string) =>
    newMember({
      id,
      projectRole,
      reportsTo,
      filledBy: chosen.startsWith("role:")
        ? { categoryId: chosen.slice("role:".length) }
        : { personId: chosen.slice("person:".length) },
      team: history.team,
      roster,
      defaultWeeklyHours: basis.defaultWeeklyHours,
      today,
      plannedPeriod: basis.project.plannedPeriod,
    });

  function submit() {
    if (choice === "") {
      problem.report("who", t("whoMissing"));
      document.getElementById(whoId)?.querySelector("input")?.focus();
      return;
    }
    if (role.trim() === "") {
      problem.report("role", t("problems.roleMissing"));
      document.getElementById(roleId)?.focus();
      return;
    }
    if (dispatch({ type: "add", member: memberFor(choice, role.trim()) })) {
      onClose(true);
      return;
    }
    problem.refused("who", store.getState().rejection?.reason ?? "invalid");
  }

  // The load does not depend on the role, which may still be blank.
  const overAllocated =
    choice === ""
      ? []
      : overAllocationIf(
          { basis, roster, team: history.team },
          [{ type: "add", member: memberFor(choice, "-") }],
          id,
        );

  const groups: { label: string; options: Option<Choice>[] }[] = [
    {
      label: t("openRoles"),
      options: basis.categories.map((category) => ({
        value: `role:${category.id}`,
        label: category.name,
        name: t("openRoleOf", { category: category.name }),
      })),
    },
    ...basis.categories.map((category) => ({
      label: category.name,
      options: available
        .filter((person) => person.categoryId === category.id)
        .map((person): Option<Choice> => {
          const occupancy = format.number(person.occupancy / 100, { style: "percent" });
          return {
            value: `person:${person.id}`,
            label: person.name,
            detail: t("occupancyToday", { percent: occupancy }),
            // Screen readers often skip the group's label: the option says it.
            name: t("personOption", {
              name: person.name,
              category: category.name,
              percent: occupancy,
            }),
          };
        }),
    })),
  ];

  const percent = format.number(1, { style: "percent" });
  const description =
    history.team.length === 0
      ? t("addFirst", { percent })
      : managerName === null
        ? t("addAtTop", { percent })
        : t("addUnder", { manager: managerName, percent });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <FormDialogContent
        closeLabel={t("close")}
        container={container}
        // Focus goes where the focus manager or `onClose` sends it.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <FormPanel
          title={t("addTitle")}
          description={description}
          onSubmit={submit}
          footer={
            <>
              <Button type="button" variant="outline" onClick={() => onClose(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit">{t("addSubmit")}</Button>
            </>
          }
        >
          <OptionList
            id={whoId}
            legend={t("who")}
            groups={groups}
            value={choice}
            onChange={choose}
            problem={problem.alertFor("who")}
            {...problem.fieldProps("who")}
          />
          <DialogField id={roleId} label={t("role")} problem={problem.alertFor("role")}>
            <input
              id={roleId}
              maxLength={100}
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setRoleTyped(true);
                problem.clear();
              }}
              className={FIELD}
              {...problem.fieldProps("role")}
            />
          </DialogField>
          <OverAllocationWarning weeks={overAllocated} />
        </FormPanel>
      </FormDialogContent>
    </Dialog>
  );
}
