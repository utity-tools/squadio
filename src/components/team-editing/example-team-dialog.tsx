"use client";

import { useFormatter, useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";

import { useScenarioStore } from "@/components/scenario/scenario-editor";
import { Button } from "@/components/ui/button";
import { Radio } from "@/components/ui/choice";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { madridToday } from "@/lib/bench/occupancy";
import {
  EXAMPLE_TEAMS,
  OMIT,
  type ExampleRole,
  type ExampleTeam,
  type RoleChoices,
  exampleChanges,
  matchCategories,
} from "@/lib/scenarios/example-teams";
import type { Change } from "@/lib/scenarios/change";
import { cn } from "@/lib/utils";

import { useFieldProblem } from "./fields";

export type ExampleTeamDialogProps = {
  /** Applies the example's adds as one step (the store's `dispatchAll`). */
  dispatchAll: (changes: readonly Change[]) => boolean;
  /** Where the dialog renders: the team region. */
  container: HTMLElement | null;
  /** `done` is true once the example was added. */
  onClose: (done: boolean) => void;
};

/**
 * «Empezar desde un ejemplo» (docs/domain.md, "Starting from an example team", D-12): one of the
 * example teams, each role matched to one of the organization's categories or left out, added as
 * open roles in one step. It shows roles and allocation only, never money, so it needs no rate
 * access. The form checks itself, in the page's language, like the other team dialogs.
 */
export function ExampleTeamDialog({ dispatchAll, container, onClose }: ExampleTeamDialogProps) {
  const t = useTranslations("ExampleTeams");
  const tEditing = useTranslations("TeamEditing");
  const store = useScenarioStore();
  const { basis } = store.getState();
  const formId = useId();
  // The web application, the domain's middle-sized example, is chosen first.
  const [team, setTeam] = useState<ExampleTeam>(() => webApp());
  const [choices, setChoices] = useState<RoleChoices>(() =>
    matchCategories(team, basis.categories),
  );
  const problem = useFieldProblem<string>();
  const selectId = (key: string) => `${formId}-${key}`;

  function pick(next: ExampleTeam) {
    setTeam(next);
    setChoices(matchCategories(next, basis.categories));
    problem.clear();
  }

  const matched = matchCategories(team, basis.categories);
  const labels = roleLabels(team, (role, number) => t("repeatedRole", { role, number }));
  const kept = team.roles.filter(({ key }) => choices[key] !== OMIT).length;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = exampleChanges(team, choices, {
      team: store.getState().history.team,
      defaultWeeklyHours: basis.defaultWeeklyHours,
      today: madridToday(new Date()),
      plannedPeriod: basis.project.plannedPeriod,
      newId: () => crypto.randomUUID(),
    });
    if (!result.ok) {
      if (result.reason === "not-empty") {
        problem.report(null, t("problems.notEmpty"));
        return;
      }
      const first = result.reason === "unchosen" ? result.roles[0] : team.roles[0]?.key;
      if (first === undefined) return;
      problem.report(
        first,
        result.reason === "unchosen" ? t("problems.unchosen") : t("problems.empty"),
      );
      document.getElementById(selectId(first))?.focus();
      return;
    }
    if (dispatchAll(result.changes)) {
      onClose(true);
      return;
    }
    problem.refused(null, store.getState().rejection?.reason ?? "invalid");
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <DialogContent
        size="lg"
        closeLabel={tEditing("close")}
        container={container}
        // Focus goes where the focus manager or `onClose` sends it.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          {/* The example on the left, what it creates on the right (the design system's D-12). */}
          <div className="grid gap-6 md:grid-cols-2">
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">{t("examples")}</legend>
              {EXAMPLE_TEAMS.map((example) => {
                const selected = example.id === team.id;
                return (
                  <label
                    key={example.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-ring",
                      selected ? "border-brand-solid" : "hover:bg-subtle",
                    )}
                  >
                    <Radio
                      name={`${formId}-example`}
                      value={example.id}
                      checked={selected}
                      onChange={() => pick(example)}
                      className="*:focus-visible:outline-none"
                    />
                    <span className="flex flex-col">
                      <span className="text-body font-semibold">
                        {t(`teams.${example.id}.name`)}
                      </span>{" "}
                      <span className="text-small text-muted-foreground">
                        {t("size", { roles: example.roles.length })}
                      </span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            <div className="flex min-w-0 flex-col gap-4">
              {team.roles.map((role) => (
                <RoleField
                  key={`${team.id}-${role.key}`}
                  role={role}
                  label={labels.get(role.key) ?? role.projectRole}
                  selectId={selectId(role.key)}
                  choice={choices[role.key] ?? null}
                  matched={matched[role.key] ?? null}
                  categories={basis.categories}
                  fieldProps={problem.fieldProps(role.key)}
                  onChoose={(value) => {
                    setChoices((last) => ({ ...last, [role.key]: value }));
                    problem.clear();
                  }}
                />
              ))}
            </div>
          </div>
          <p className="text-small text-muted-foreground">
            {basis.project.plannedPeriod ? t("datesPlanned") : t("datesNextMonth")}
          </p>
          {problem.alert}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onClose(false)}>
              {tEditing("cancel")}
            </Button>
            <Button type="submit">{t("submit", { count: kept })}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The web application example, which always exists. */
function webApp(): ExampleTeam {
  const found = EXAMPLE_TEAMS.find(({ id }) => id === "web-app") ?? EXAMPLE_TEAMS[0];
  if (!found) throw new Error("No example teams");
  return found;
}

/**
 * Each role's name in the table: its project role, numbered when the example repeats it (two
 * Senior Developers), so every select has a name of its own.
 */
function roleLabels(
  team: ExampleTeam,
  numbered: (role: string, number: number) => string,
): Map<string, string> {
  const seen = new Map<string, number>();
  const repeated = (name: string) =>
    team.roles.filter(({ projectRole }) => projectRole === name).length > 1;
  return new Map(
    team.roles.map(({ key, projectRole }) => {
      const number = (seen.get(projectRole) ?? 0) + 1;
      seen.set(projectRole, number);
      return [key, repeated(projectRole) ? numbered(projectRole, number) : projectRole];
    }),
  );
}

type RoleFieldProps = {
  role: ExampleRole;
  /** The role's name, numbered when the example repeats it. */
  label: string;
  selectId: string;
  choice: string | null;
  /** The category chosen first, by name; none says the organization lacks one. */
  matched: string | null;
  categories: readonly { id: string; name: string }[];
  /** While a problem is about this role: `aria-invalid` and the alert's id. */
  fieldProps: { "aria-invalid"?: boolean; "aria-describedby"?: string };
  onChoose: (value: string) => void;
};

/**
 * One role the example creates: its name and allocation, which never wrap apart, and the
 * organization's category it takes, or «Dejar fuera».
 */
function RoleField({
  role,
  label,
  selectId,
  choice,
  matched,
  categories,
  fieldProps,
  onChoose,
}: RoleFieldProps) {
  const t = useTranslations("ExampleTeams");
  const format = useFormatter();
  const hintId = `${selectId}-hint`;
  return (
    <div data-slot="field" className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={selectId} className="text-body font-medium">
        {label}{" "}
        <span className="whitespace-nowrap tabular-nums">
          · {format.number(role.allocation / 100, { style: "percent" })}
        </span>
      </label>
      <Select
        id={selectId}
        value={choice ?? ""}
        onChange={(event) => onChoose(event.target.value)}
        {...fieldProps}
        // The hint that the organization lacks the role's category stays read with the problem.
        aria-describedby={
          [matched === null ? hintId : null, fieldProps["aria-describedby"]]
            .filter(Boolean)
            .join(" ") || undefined
        }
      >
        <option value="" disabled>
          {t("chooseCategory")}
        </option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
        <option value={OMIT}>{t("omit")}</option>
      </Select>
      {matched === null && (
        <p id={hintId} className="text-small text-muted-foreground">
          {t("noMatch", { role: role.projectRole })}
        </p>
      )}
    </div>
  );
}
