import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { TeamAssignment } from "@/lib/scenarios/scenario-view";
import { layoutTeam } from "@/lib/layout/compact-layout";
import { assignmentCards } from "@/lib/team-tree/cards";
import { renderWithIntl } from "@/test/render";

import type { TeamEditing } from "@/components/team-editing/team-editing";

import { type TeamTableProps, TeamTable } from "./team-table";

const span = { start: "2027-04-01", end: "2027-09-29", workingDays: 130 };

const seat = { weeklyHours: 40, startDate: span.start, endDate: span.end };

/** The guide case plus a developer under the tech lead, so a row below the root has reports. */
const team: TeamAssignment[] = [
  {
    ...seat,
    id: "pm",
    projectRole: "Project manager",
    category: { id: "c-pm", name: "Project Manager" },
    person: { id: "p-pm", name: "Project Manager 1" },
    reportsTo: null,
    allocation: 50,
  },
  {
    ...seat,
    id: "lead",
    projectRole: "Tech lead",
    category: { id: "c-senior", name: "Senior Developer" },
    person: { id: "p-senior", name: "Senior Developer 1" },
    reportsTo: "pm",
    allocation: 100,
  },
  {
    ...seat,
    id: "dev",
    projectRole: "Backend developer",
    category: { id: "c-back", name: "Backend Developer" },
    person: { id: "p-back", name: "Backend Developer 1" },
    reportsTo: "lead",
    allocation: 100,
  },
  {
    ...seat,
    id: "front",
    projectRole: "",
    category: { id: "c-front", name: "Frontend Developer" },
    person: { id: "p-front", name: "Frontend Developer 1" },
    reportsTo: "pm",
    allocation: 100,
    endDate: "2027-06-30",
  },
  {
    ...seat,
    id: "ops",
    projectRole: "DevOps engineer",
    category: { id: "c-ops", name: "DevOps Engineer" },
    person: null,
    reportsTo: "pm",
    allocation: 50,
  },
];

const hours = team.map(({ id }) => ({ id, nominalHours: 1040, effectiveHours: 897.5 }));

const layout = layoutTeam(team);
if (!layout.ok) throw new Error("expected a layout");

const data = {
  team: team.map(({ id, reportsTo }) => ({ id, reportsTo })),
  nodes: layout.nodes,
  cards: assignmentCards(team, hours, span),
};

/** The table with its state held here, as the scenario page will hold it. */
function Stateful(props: Partial<TeamTableProps>) {
  const [selected, setSelected] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  return (
    <TeamTable
      {...data}
      selected={selected}
      onSelect={setSelected}
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      {...props}
    />
  );
}

/** The body rows, by their title. */
const row = (name: string) =>
  screen
    .getAllByRole("row")
    .find(
      (candidate) =>
        candidate.dataset.row !== undefined &&
        candidate.querySelector("[data-title]")?.textContent === name,
    )!;

const bodyRows = () =>
  screen
    .getAllByRole("row")
    .filter((candidate) => candidate.dataset.row !== undefined && candidate.closest("[data-body]"));

/** The totals footer's row. */
const footer = () => screen.getByRole("rowheader").closest<HTMLElement>("[role=row]")!;

/** Enough of the editing hooks for the rows' menus. */
const editing = {
  add: vi.fn(),
  addExample: vi.fn(),
  edit: vi.fn(),
  move: vi.fn(),
  canMove: () => true,
  remove: vi.fn(),
  nameOf: (id: string) => id,
  region: null,
} as unknown as TeamEditing;

const cells = (name: string) =>
  within(row(name))
    .getAllByRole("gridcell")
    .map((cell) => cell.textContent);

describe("TeamTable", () => {
  it("is a labelled treegrid with instructions and four columns (E-07)", () => {
    renderWithIntl(<Stateful />);

    const grid = screen.getByRole("treegrid", { name: "Tabla del equipo" });
    expect(grid).toHaveAccessibleDescription(/^Muévete con las flechas/);
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Equipo",
      "Dedicación",
      "Fechas",
      "Horas efectivas",
    ]);
  });

  it("adds a column for the rows' menus where the team can be edited", () => {
    renderWithIntl(<Stateful editing={editing} />);

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Equipo",
      "Dedicación",
      "Fechas",
      "Horas efectivas",
      "Acciones",
    ]);
    expect(within(row("Tech lead")).getAllByRole("gridcell")).toHaveLength(5);
  });

  it("opens a row's menu from its visible button, selecting the row", async () => {
    renderWithIntl(<Stateful editing={editing} />);

    const button = within(row("Tech lead")).getByRole("button", { name: "Acciones de lead" });
    expect(button).toHaveAttribute("tabindex", "-1");
    await userEvent.click(button);

    expect(row("Tech lead")).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByRole("menu", { name: "Acciones de lead" })).toBeInTheDocument();
  });

  it("reaches the menu's cell with the keys, and opens the menu with Enter there", async () => {
    renderWithIntl(<Stateful editing={editing} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}{End}");

    expect(within(row("Tech lead")).getAllByRole("gridcell")[4]).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("menu", { name: "Acciones de lead" })).toBeInTheDocument();
  });

  it("opens a row's menu with a right click, and gives the row focus back on Escape", async () => {
    renderWithIntl(<Stateful editing={editing} />);

    fireEvent.contextMenu(row("Tech lead"));
    expect(await screen.findByRole("menu", { name: "Acciones de lead" })).toBeInTheDocument();
    expect(row("Tech lead")).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(row("Tech lead")).toHaveFocus();
  });

  it("leaves the keys on the menu's button to the menu, and keeps the row the tab stop", async () => {
    renderWithIntl(<Stateful editing={editing} />);
    const button = within(row("Tech lead")).getByRole("button", { name: "Acciones de lead" });
    act(() => button.focus());

    expect(row("Tech lead")).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(button, { key: "ArrowDown" });
    expect(row("Backend developer")).not.toHaveFocus();
    expect(row("Tech lead")).toHaveAttribute("aria-selected", "true");
  });

  it("opens a row's menu with Enter on the row", async () => {
    renderWithIntl(<Stateful editing={editing} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{Enter}");

    expect(await screen.findByRole("menu", { name: "Acciones de lead" })).toBeInTheDocument();
  });

  it("lays each row out as a card in a narrow area, its header row heard but not seen", () => {
    renderWithIntl(<Stateful editing={editing} />);

    const grid = screen.getByRole("treegrid");
    // Container queries: the table's own width decides, not the window's; it never scrolls sideways.
    expect(grid.closest(".\\@container")).not.toBeNull();
    expect(grid.closest(".overflow-x-auto")).toBeNull();
    const header = screen.getAllByRole("row")[0]!;
    expect(header).toHaveClass("@max-2xl:sr-only");
    expect(row("Tech lead")).toHaveClass("flex", "flex-wrap", "@2xl:grid");
    expect(footer()).toHaveClass("flex", "@2xl:grid");
    // The menu's button goes to the card's end.
    expect(within(row("Tech lead")).getAllByRole("gridcell")[4]).toHaveClass("@max-2xl:ms-auto");
  });

  it("says the hours' unit on a card, for the eye only, as the header is hidden there", () => {
    renderWithIntl(<Stateful />);

    const hours = within(row("Tech lead")).getAllByRole("gridcell")[3]!;
    const unit = hours.querySelector("[data-unit]")!;
    expect(unit).toHaveAttribute("aria-hidden", "true");
    expect(unit).toHaveClass("@2xl:hidden");
    expect(hours).toHaveClass("whitespace-nowrap");
  });

  it("gives the chevron and the menu's button 2.75 rem targets on a coarse pointer", () => {
    renderWithIntl(<Stateful editing={editing} />);

    // The chevron's width is a variable the card's figures line up with, at either size.
    expect(row("Tech lead")).toHaveClass("[--toggle:1.5rem]", "pointer-coarse:[--toggle:2.75rem]");
    expect(row("Tech lead").querySelector("[data-toggle]")).toHaveClass("size-(--toggle)");
    expect(row("Backend developer").querySelector("[data-toggle-space]")).toHaveClass(
      "size-(--toggle)",
    );
    expect(within(row("Tech lead")).getAllByRole("gridcell")[1]).toHaveClass(
      "@max-2xl:ps-[calc(var(--indent)+var(--toggle)+0.5rem)]",
    );
    expect(within(row("Tech lead")).getByRole("button")).toHaveClass("pointer-coarse:size-11");
  });

  it("keeps the footer's empty cells a place for the focus ring on a card", () => {
    renderWithIntl(<Stateful editing={editing} />);

    for (const cell of within(footer()).getAllByRole("gridcell")) {
      expect(cell).toHaveClass("@max-2xl:min-w-4");
    }
  });

  it("lists the team depth first, siblings in the tree's order, with their tree position", () => {
    renderWithIntl(<Stateful />);

    expect(
      bodyRows().map((candidate) => [
        candidate.querySelector("[data-title]")?.textContent,
        candidate.getAttribute("aria-level"),
        candidate.getAttribute("aria-posinset"),
        candidate.getAttribute("aria-setsize"),
        candidate.getAttribute("aria-expanded"),
      ]),
    ).toEqual([
      ["Project manager", "1", "1", "1", "true"],
      ["Tech lead", "2", "1", "3", "true"],
      ["Backend developer", "3", "1", "1", null],
      ["Frontend Developer", "2", "2", "3", null],
      ["DevOps engineer", "2", "3", "3", null],
    ]);
  });

  it("shows who fills the role, the allocation, the dates and the effective hours", () => {
    renderWithIntl(<Stateful />);

    expect(cells("Tech lead")).toEqual([
      "Tech lead, Senior Developer 1 · Senior Developer",
      "100\u00a0%",
      "Todo el proyecto",
      "897,5\u00a0h",
    ]);
    // Intl spaces the range with thin and no-break spaces.
    expect(cells("Frontend Developer")[2]).toMatch(/^1\sabr\s–\s30\sjun\s2027$/);
  });

  it("marks an open role with text and an icon", () => {
    renderWithIntl(<Stateful />);

    const team = within(row("DevOps engineer")).getAllByRole("gridcell")[0]!;
    expect(team).toHaveTextContent("DevOps engineer, Vacante · DevOps Engineer");
    expect(team.querySelector("[data-person] svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("counts the people and open roles and totals the effective hours, without money", () => {
    renderWithIntl(<Stateful />);

    expect(screen.getByRole("rowheader")).toHaveTextContent("4 personas y 1 vacante");
    // One cell per column, the total under its own header.
    expect(
      within(footer())
        .getAllByRole("gridcell")
        .map((cell) => cell.textContent),
    ).toEqual(["", "", "4487,5\u00a0h"]);
    expect(screen.getByRole("treegrid")).not.toHaveTextContent("€");
  });

  it("leaves the open roles out of the count when there are none", () => {
    const filled = team.map((member) =>
      member.person ? member : { ...member, person: { id: "p-ops", name: "DevOps Engineer 1" } },
    );
    renderWithIntl(<Stateful cards={assignmentCards(filled, hours, span)} />);

    expect(screen.getByRole("rowheader")).toHaveTextContent(/^5 personas$/);
  });

  it("is one tab stop that starts at the first row and selects what it focuses", async () => {
    renderWithIntl(<Stateful />);

    await userEvent.tab();

    expect(row("Project manager")).toHaveFocus();
    expect(row("Project manager")).toHaveAttribute("aria-selected", "true");
    expect(row("Tech lead")).toHaveAttribute("aria-selected", "false");
    const grid = screen.getByRole("treegrid");
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it("moves through rows and cells with the treegrid keys", async () => {
    renderWithIntl(<Stateful />);
    await userEvent.tab();

    await userEvent.keyboard("{ArrowDown}");
    expect(row("Tech lead")).toHaveFocus();
    expect(row("Tech lead")).toHaveAttribute("tabindex", "0");

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    const leadCells = within(row("Tech lead")).getAllByRole("gridcell");
    expect(leadCells[1]).toHaveFocus();
    expect(leadCells[1]).toHaveAttribute("tabindex", "0");
    expect(row("Tech lead")).toHaveAttribute("tabindex", "-1");

    await userEvent.keyboard("{ArrowDown}");
    expect(within(row("Backend developer")).getAllByRole("gridcell")[1]).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(within(row("Backend developer")).getAllByRole("gridcell")[3]).toHaveFocus();
    await userEvent.keyboard("{Home}{ArrowLeft}");
    expect(row("Backend developer")).toHaveFocus();

    await userEvent.keyboard("{ArrowLeft}");
    expect(row("Tech lead")).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(row("Project manager")).toHaveFocus();
    await userEvent.keyboard("{End}{ArrowUp}");
    expect(row("DevOps engineer")).toHaveFocus();
  });

  it("reaches the totals footer with the keys, without selecting it", async () => {
    renderWithIntl(<Stateful />);
    await userEvent.tab();

    await userEvent.keyboard("{End}");
    expect(footer()).toHaveFocus();
    expect(footer()).toHaveAttribute("aria-level", "1");
    expect(footer()).not.toHaveAttribute("aria-selected");
    expect(footer()).toHaveAttribute("tabindex", "0");
    expect(row("Project manager")).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(within(footer()).getAllByRole("gridcell")[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(within(row("DevOps engineer")).getAllByRole("gridcell")[1]).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowLeft}{ArrowLeft}{ArrowUp}");
    expect(row("DevOps engineer")).toHaveFocus();
  });

  it("goes to the first and last row with Control, keeping the column from a cell", async () => {
    renderWithIntl(<Stateful />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}{ArrowRight}");
    expect(within(row("Tech lead")).getAllByRole("gridcell")[1]).toHaveFocus();

    await userEvent.keyboard("{Control>}{End}{/Control}");
    expect(within(footer()).getAllByRole("gridcell")[0]).toHaveFocus();
    await userEvent.keyboard("{Control>}{Home}{/Control}");
    expect(within(row("Project manager")).getAllByRole("gridcell")[1]).toHaveFocus();
  });

  it("keeps Space on a row from scrolling the page", async () => {
    renderWithIntl(<Stateful />);
    await userEvent.tab();

    expect(fireEvent.keyDown(row("Project manager"), { key: " " })).toBe(false);
    expect(row("Project manager")).toHaveFocus();
  });

  it("marks the selected row with more than its colour", async () => {
    renderWithIntl(<Stateful />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}");

    // A bar inside the first cell, a little in from the table's edge; decoration for the eye,
    // since aria-selected already tells assistive technologies.
    const marker = row("Tech lead").querySelector("[data-selected-marker]");
    expect(marker).toBe(within(row("Tech lead")).getAllByRole("gridcell")[0]!.firstElementChild);
    expect(marker).toHaveAttribute("aria-hidden", "true");
    expect(marker).toHaveClass("bg-primary");
    expect(row("Tech lead")).toHaveClass("bg-selected");
    expect(row("Project manager").querySelector("[data-selected-marker]")).toBeNull();
    expect(row("Project manager")).not.toHaveClass("bg-selected");
  });

  it("collapses and expands with the arrows, hiding the reports", async () => {
    renderWithIntl(<Stateful />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{ArrowLeft}");
    expect(row("Tech lead")).toHaveAttribute("aria-expanded", "false");
    expect(row("Tech lead")).toHaveFocus();
    expect(bodyRows()).toHaveLength(4);

    await userEvent.keyboard("{ArrowRight}");
    expect(row("Tech lead")).toHaveAttribute("aria-expanded", "true");
    expect(bodyRows()).toHaveLength(5);

    await userEvent.keyboard("{Home}{ArrowLeft}");
    expect(bodyRows()).toHaveLength(1);
  });

  it("selects a row on click and toggles it with its chevron", async () => {
    renderWithIntl(<Stateful />);

    await userEvent.click(within(row("DevOps engineer")).getAllByRole("gridcell")[2]!);
    expect(row("DevOps engineer")).toHaveAttribute("aria-selected", "true");

    await userEvent.click(row("Tech lead").querySelector("[data-toggle]")!);
    expect(row("Tech lead")).toHaveAttribute("aria-expanded", "false");
    expect(row("Tech lead")).toHaveAttribute("aria-selected", "true");
    expect(bodyRows()).toHaveLength(4);
  });

  it("takes its selection and collapsed rows from its props", async () => {
    const onSelect = vi.fn();
    const onCollapsedChange = vi.fn();
    renderWithIntl(
      <TeamTable
        {...data}
        selected="pm"
        onSelect={onSelect}
        collapsed={new Set(["pm"])}
        onCollapsedChange={onCollapsedChange}
      />,
      { locale: "en" },
    );

    expect(bodyRows()).toHaveLength(1);
    expect(row("Project manager")).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(row("Project manager"), { key: "ArrowRight" });
    expect(onCollapsedChange).toHaveBeenCalledWith(new Set());
    expect(screen.getByRole("treegrid", { name: "Team table" })).toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("flags the rows whose category has no rate in the team cell, with an icon and text", () => {
    const cards = assignmentCards(team, hours, span, { withoutRate: new Set(["c-senior"]) });
    renderWithIntl(<Stateful cards={cards} />);

    const flag = row("Tech lead").querySelector("[data-missing-rate]")!;
    expect(within(row("Tech lead")).getAllByRole("gridcell")[0]).toContainElement(
      flag as HTMLElement,
    );
    expect(cells("Tech lead")[0]).toBe(
      "Tech lead, Senior Developer 1 · Senior Developer, Falta el coste",
    );
    expect(flag).toHaveClass("text-status-warn-text");
    expect(flag.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(flag.querySelector("svg")).toHaveClass("text-status-warn");
  });

  it("sets a selected row's flags in the row's own colour, so they read on its background", async () => {
    const cards = assignmentCards(team, hours, span, { withoutRate: new Set(["c-senior"]) });
    renderWithIntl(<Stateful cards={cards} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}");

    const flag = row("Tech lead").querySelector("[data-missing-rate]")!;
    expect(flag).toHaveClass("text-selected-foreground");
    expect(flag).not.toHaveClass("text-status-warn-text");
    expect(flag.querySelector("svg")).toHaveClass("text-status-warn");
    expect(row("Project manager").querySelector("[data-missing-rate]")).toBeNull();
  });

  it("flags the rows outside the planned period in the team cell, with how far outside", () => {
    const plannedPeriod = { start: "2027-04-01", end: "2027-06-15" };
    const cards = assignmentCards(team, hours, span, { plannedPeriod });
    renderWithIntl(<Stateful cards={cards} />);

    expect(cells("Tech lead")[0]).toBe(
      "Tech lead, Senior Developer 1 · Senior Developer, Acaba 106 días después del periodo previsto",
    );
    expect(row("Tech lead").querySelector("[data-outside-period]")).toHaveClass(
      "text-status-warn-text",
    );
    expect(cells("Tech lead")[2]).toBe("Todo el proyecto");
    expect(cells("Frontend Developer")[0]).toContain("Acaba 15 días después del periodo previsto");
  });

  it("flags an over-allocated person in the team cell, saying the weeks to a screen reader", () => {
    const weeks = [
      {
        start: "2027-04-05",
        end: "2027-04-11",
        figure: { percent: 150, over: true, aboveHundred: false },
        projects: [],
      },
    ];
    const cards = assignmentCards(team, hours, span, { overAllocated: new Map([["lead", weeks]]) });
    renderWithIntl(<Stateful cards={cards} />);

    const flag = row("Tech lead").querySelector<HTMLElement>("[data-over-allocated]")!;
    expect(within(row("Tech lead")).getAllByRole("gridcell")[0]).toContainElement(flag);
    expect(flag).toHaveClass("text-status-warn-text");
    expect(within(flag).getByText("1 semana por encima del 100 %")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(flag).toHaveTextContent(/Por encima del 100 % en 1 semana/);
  });

  it("marks no row when every category has a rate", () => {
    renderWithIntl(<Stateful />);

    expect(screen.queryByText("Falta el coste")).not.toBeInTheDocument();
  });
});
