"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { ScenarioEditor, ScenarioStoreProvider } from "@/components/scenario/scenario-editor";
import { AddMemberDialog } from "@/components/team-editing/add-member-dialog";
import { EditMemberDialog } from "@/components/team-editing/edit-member-dialog";
import { MoveMemberDialog } from "@/components/team-editing/move-member-dialog";
import { Button } from "@/components/ui/button";
import type { Member as TeamMember } from "@/lib/scenarios/change";
import type { RosterPerson, ScenarioBasis } from "@/lib/scenarios/scenario-view";

import { Doc } from "./doc";

// Synthetic, as every sample's data: a team of three, and a person another project takes 80% of.
export const id = (kind: string, n: number) =>
  `00000000-0000-4000-8000-${kind}${String(n).padStart(11, "0")}`;
const SENIOR = id("c", 1);
const MANAGER = id("c", 2);
const PERIOD = { start: "2027-04-05", end: "2027-04-30" };

const person = (n: number, name: string, categoryId: string, occupancy: number): RosterPerson => ({
  id: id("e", n),
  name,
  categoryId,
  weeklyHours: 40,
  active: true,
  occupancy,
});

export const BASIS: ScenarioBasis = {
  project: {
    id: "project",
    name: "Customer portal",
    client: "Client",
    pricingModel: "time_and_materials",
    plannedPeriod: PERIOD,
    description: null,
  },
  scenario: { name: "Plan A", chosen: false, otherChosen: null },
  categories: [
    { id: SENIOR, name: "Senior Developer" },
    { id: MANAGER, name: "Project Manager" },
  ],
  people: [
    person(1, "Marc Oliva", SENIOR, 80),
    person(2, "Inés Prado", SENIOR, 20),
    person(3, "Nora Vidal", MANAGER, 0),
  ],
  defaultWeeklyHours: 40,
  commitments: [
    {
      id: id("d", 1),
      personId: id("e", 1),
      projectId: "other",
      projectName: "Mobile app",
      allocation: 80,
      startDate: PERIOD.start,
      endDate: "2027-04-16",
    },
  ],
  engine: {
    rateAccess: false,
    input: {
      scenario: { pricing: { model: "timeAndMaterials" }, assignments: [], extraCosts: [] },
      rates: [],
      costSettings: {
        overheadBasisPoints: 0,
        bufferBasisPoints: 0,
        netAnnualHours: 1_600,
        calendarWorkingHours: 0,
      },
      targetMargin: 0,
    },
  },
};

const seat = (
  n: number,
  projectRole: string,
  categoryId: string,
  reportsTo: string | null,
): TeamMember => ({
  id: id("a", n),
  projectRole,
  categoryId,
  personId: null,
  reportsTo,
  weeklyHours: 40,
  allocation: 100,
  startDate: PERIOD.start,
  endDate: PERIOD.end,
});
const LEAD = id("a", 2);
const TEAM = [
  seat(1, "Project manager", MANAGER, null),
  seat(2, "Tech lead", SENIOR, id("a", 1)),
  seat(3, "Backend", SENIOR, id("a", 1)),
];
const EDITING = { basis: BASIS, team: TEAM, version: 1 };

/** Taken, and forgotten: the sample's team stays as it is, so there is nothing to save. */
export const taken = () => true;
export const save = async () => ({ ok: false as const, reason: "failed" as const });

/** The app's own dialogs, each with its button. */
export function Member() {
  const t = useTranslations("TeamEditing");
  const [open, setOpen] = useState<{ kind: "add" | "edit" | "move"; from: HTMLElement } | null>(
    null,
  );
  const nameOf = (member: string) => TEAM.find((one) => one.id === member)?.projectRole ?? "";
  const dialog = {
    dispatch: taken,
    container: null,
    onClose: () => {
      setOpen(null);
      requestAnimationFrame(() => open?.from.focus());
    },
  };
  return (
    <Doc id="team-member">
      <ScenarioStoreProvider>
        <ScenarioEditor scenarioId="sample" editing={EDITING} save={save}>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["add", t("addToTeam")],
                ["edit", t("edit")],
                ["move", t("moveTo")],
              ] as const
            ).map(([kind, label]) => (
              <Button
                key={kind}
                variant="outline"
                aria-haspopup="dialog"
                onClick={(event) => setOpen({ kind, from: event.currentTarget })}
              >
                {label}
              </Button>
            ))}
          </div>
          {open?.kind === "add" && (
            <AddMemberDialog {...dialog} reportsTo={LEAD} managerName={nameOf(LEAD)} />
          )}
          {open?.kind === "edit" && <EditMemberDialog {...dialog} id={LEAD} name={nameOf(LEAD)} />}
          {open?.kind === "move" && <MoveMemberDialog {...dialog} id={LEAD} nameOf={nameOf} />}
        </ScenarioEditor>
      </ScenarioStoreProvider>
    </Doc>
  );
}
