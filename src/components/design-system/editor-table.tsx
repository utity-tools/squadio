"use client";

import { useState } from "react";

import type { TeamEditing } from "@/components/team-editing/team-editing";
import { TeamTable } from "@/components/team-table/team-table";
import { layoutTeam } from "@/lib/layout/compact-layout";
import type { TeamAssignment } from "@/lib/scenarios/scenario-view";
import { assignmentCards } from "@/lib/team-tree/cards";

import { Doc } from "./doc";

// ---------------------------------------------------------------- team table

/** Synthetic: a project of 130 working days and the people who staff it. */
const SPAN = { start: "2027-03-01", end: "2027-08-27", workingDays: 130 };

const seat = { weeklyHours: 40, startDate: SPAN.start, endDate: SPAN.end };

const TEAM: TeamAssignment[] = [
  {
    ...seat,
    id: "pm",
    projectRole: "Project manager",
    category: { id: "c-pm", name: "Project Manager" },
    person: { id: "lucia", name: "Lucía Ferrer" },
    reportsTo: null,
    allocation: 50,
  },
  {
    ...seat,
    id: "lead",
    projectRole: "Tech lead",
    category: { id: "c-senior", name: "Senior Developer" },
    person: { id: "marc", name: "Marc Oliva" },
    reportsTo: "pm",
    allocation: 100,
  },
  {
    ...seat,
    id: "front",
    projectRole: "Frontend",
    category: { id: "c-front", name: "Frontend Developer" },
    person: { id: "ines", name: "Inés Prado" },
    reportsTo: "lead",
    allocation: 60,
    endDate: "2027-06-30",
  },
  {
    ...seat,
    id: "ops",
    projectRole: "DevOps",
    category: { id: "c-ops", name: "DevOps Engineer" },
    person: null,
    reportsTo: "pm",
    allocation: 50,
  },
];

/** Each seat's hours, as the engine would count them. */
const HOURS = [
  { id: "pm", nominalHours: 520, effectiveHours: 468 },
  { id: "lead", nominalHours: 1040, effectiveHours: 936 },
  { id: "front", nominalHours: 408, effectiveHours: 367.2 },
  { id: "ops", nominalHours: 520, effectiveHours: 468 },
];

const LAYOUT = layoutTeam(TEAM);

const CARDS = assignmentCards(TEAM, HOURS, SPAN, {
  withoutRate: new Set(["c-ops"]),
  overAllocated: new Map([
    [
      "lead",
      [
        {
          start: "2027-03-01",
          end: "2027-03-07",
          figure: { percent: 130, over: true, aboveHundred: true },
          projects: [{ id: "portal", name: "Portal" }],
        },
        {
          start: "2027-03-08",
          end: "2027-03-14",
          figure: { percent: 130, over: true, aboveHundred: true },
          projects: [{ id: "portal", name: "Portal" }],
        },
      ],
    ],
  ]),
});

/**
 * The rows' menus, drawn as the editor draws them; their items do nothing, as the sample has no
 * team to change.
 */
const NO_EDITS: TeamEditing = {
  add: () => {},
  addExample: () => {},
  edit: () => {},
  move: () => {},
  canMove: () => true,
  remove: () => {},
  nameOf: (id) => TEAM.find((member) => member.id === id)?.projectRole ?? id,
  focusRequest: null,
  focusDone: () => {},
  region: null,
  memory: () => ({ selected: null, focused: false }),
  remember: () => {},
  renameOf: (id) => id,
};

/** The app's own table, on a synthetic team: a table where it has room, a card per row where not. */
export function TeamScreen() {
  const [selected, setSelected] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  // A fixed team without cycles always lays out.
  if (!LAYOUT.ok) throw new Error("The sample team has no layout");
  return (
    <Doc id="team-table">
      <TeamTable
        team={TEAM.map(({ id, reportsTo }) => ({ id, reportsTo }))}
        nodes={LAYOUT.nodes}
        cards={CARDS}
        selected={selected}
        onSelect={setSelected}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        editing={NO_EDITS}
      />
    </Doc>
  );
}
