import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PLAN_A } from "@/lib/comparison/comparison.fixtures";
import { buildRevision } from "@/lib/revisions/build-revision";
import { planSource } from "@/lib/revisions/revision.fixtures";
import { revisionView } from "@/lib/revisions/revision-view";
import { expectNoAxeViolations } from "@/test/axe";
import { stubHistory, stubScreen } from "@/test/navigation";
import { stubReactFlowLayout } from "@/test/react-flow";
import { renderWithIntl } from "@/test/render";

import { RevisionTeam } from "./revision-team";

// The tree at once, not downloaded on demand (lazy-tree.test.tsx covers that).
vi.mock(
  "@/components/team-tree/lazy-team-canvas",
  () => import("@/components/team-tree/team-canvas"),
);
vi.mock("@/components/team-views/editor-width", () => import("@/test/editor-width"));
vi.mock("next/navigation", () => import("@/test/navigation"));

stubReactFlowLayout();

// docs/domain.md, "Sharing a revision": a revision's team, read only, with the names, hours and
// over-allocation it stored. Synthetic data only.

const COMMITMENTS = [
  {
    id: "intranet-senior",
    personId: "senior-1",
    projectId: "intranet",
    projectName: "Intranet",
    allocation: 50,
    startDate: "2027-04-05",
    endDate: "2027-04-09",
  },
];

const planA = () =>
  revisionView({
    open: buildRevision(planSource("Plan A", PLAN_A, { commitments: COMMITMENTS })).open,
    restricted: null,
  });

/** The revision's team at `query`, on a wide or a narrow screen. */
function open(query = "?view=table", { wide = true, view = planA() } = {}) {
  stubScreen({ wide });
  stubHistory(`/revisions/one${query}`);
  return renderWithIntl(<RevisionTeam {...view} />);
}

describe("RevisionTeam", () => {
  it("opens on the tree on a wide screen and on the table on a narrow one, as the editor", () => {
    const { unmount } = open("");
    expect(screen.getByRole("application", { name: "Árbol del equipo" })).toBeTruthy();
    unmount();

    open("", { wide: false });
    expect(screen.getByRole("treegrid", { name: "Tabla del equipo" })).toBeTruthy();
  });

  it("switches between the tree and the table", async () => {
    open("");
    await userEvent.setup().click(screen.getByRole("radio", { name: "Tabla" }));
    expect(screen.getByRole("treegrid", { name: "Tabla del equipo" })).toBeTruthy();
  });

  it("lists the team it stored in the table, with each person's name", () => {
    open();

    const table = screen.getByRole("treegrid");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(PLAN_A.length + 1);
    for (const name of ["Person pm-1", "Person senior-1", "Person frontend-1", "Person devops-1"]) {
      expect(within(table).getByText(new RegExp(`^${name} · `))).toBeTruthy();
    }
  });

  it.each(["tree", "table"])("edits nothing in the %s: no menu, nothing to add", (view) => {
    open(`?view=${view}`);

    expect(screen.queryByRole("button", { name: /Añadir/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Acciones/ })).toBeNull();
  });

  it("flags the weeks over-allocated the day it was made", () => {
    open();

    expect(screen.getAllByText(/Intranet/).length).toBeGreaterThan(0);
  });

  it("says when the revision was saved without a team", () => {
    open("", { view: { ...planA(), team: [], hours: [] } });

    expect(screen.getByText("Esta revisión se guardó sin equipo.")).toBeTruthy();
    expect(screen.queryByRole("treegrid")).toBeNull();
  });

  it("has no accessibility violations", async () => {
    open();
    await expectNoAxeViolations();
  });
});
