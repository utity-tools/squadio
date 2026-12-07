import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { layoutTeam } from "@/lib/layout/compact-layout";
import type { TeamNotice } from "@/lib/scenarios/team-notices";
import { assignmentCards } from "@/lib/team-tree/cards";
import { guideHours, guideSpan, guideTeam } from "@/test/guide-team";
import { stubHistory, stubScreen } from "@/test/navigation";
import { stubReactFlowLayout } from "@/test/react-flow";
import { renderWithIntl } from "@/test/render";

import es from "../../../messages/es.json";
import { TeamViews, TeamViewsSkeleton } from "./team-views";

vi.mock("next/navigation", () => import("@/test/navigation"));

stubReactFlowLayout();

const layout = layoutTeam(guideTeam);
if (!layout.ok) throw new Error("expected a layout");

const data = {
  team: guideTeam.map(({ id, reportsTo }) => ({ id, reportsTo })),
  nodes: layout.nodes,
  cards: assignmentCards(guideTeam, guideHours, guideSpan),
};

const PATH = "/scenarios/guide";

const LOCKED: TeamNotice = { kind: "locked", tone: "plain", reason: "revision" };

/** Opens the views at `query` on a wide or a narrow screen. */
function open(query: string, { wide = true, deferred = false } = {}) {
  const screenSize = stubScreen({ wide });
  const replaceState = stubHistory(`${PATH}${query}`, { deferred });
  const view = renderWithIntl(<TeamViews {...data} />);
  return { replaceState, screenSize, rerender: view.rerender };
}

const tree = () => screen.queryByRole("application", { name: "Árbol del equipo" });
const table = () => screen.queryByRole("treegrid", { name: "Tabla del equipo" });
const option = (name: string) => screen.getByRole("radio", { name });
const node = (name: RegExp) => screen.getByRole("button", { name });
const row = (title: string) =>
  screen
    .getAllByRole("row")
    .find((candidate) => within(candidate).queryAllByRole("gridcell")[0]?.textContent === title)!;
const bodyRows = () =>
  screen
    .getAllByRole("row")
    .filter((candidate) => candidate.dataset.row !== undefined && candidate.closest("tbody"));

/** The URL the last `replaceState` call wrote. */
const lastUrl = (replaceState: ReturnType<typeof stubHistory>) => replaceState.mock.lastCall?.[2];

describe("TeamViews", () => {
  it("lists the team's notices in the bar, over the view", () => {
    stubScreen({ wide: true });
    stubHistory(PATH);
    renderWithIntl(<TeamViews {...data} notices={[LOCKED]} />);

    const notices = screen.getByRole("region", { name: "Avisos del equipo" });
    expect(notices).toHaveTextContent("Equipo bloqueado: muestra la revisión elegida.");
    expect(notices.closest("[data-view-bar]")).not.toHaveClass("lg:border-0");
    // A short window never squeezes the bar: its notices would spill over the team.
    expect(notices.closest("[data-view-bar]")).toHaveClass("shrink-0");
  });

  it("lists the notices before the URL is known, «Ver» waiting for the views", () => {
    renderWithIntl(
      <TeamViewsSkeleton
        notices={[{ kind: "outsidePeriod", tone: "warn", count: 1, first: "a" }]}
      />,
    );
    expect(screen.getByRole("region", { name: "Avisos del equipo" })).toHaveTextContent(
      "Una asignación cae fuera del periodo previsto.",
    );
    expect(screen.queryByRole("button", { name: "Ver" })).not.toBeInTheDocument();
  });

  it("lists nothing, and the bar goes flat from lg, without notices", () => {
    open("");

    expect(screen.queryByRole("region", { name: "Avisos del equipo" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("radiogroup", { name: "Vista" }).closest("[data-view-bar]"),
    ).toHaveClass("lg:border-0");
  });

  it("selects and focuses the assignment a notice shows, in either view", async () => {
    const last = data.team.at(-1)!.id;
    const root = data.team.find(({ reportsTo }) => reportsTo === null)!.id;
    // In the table its row starts hidden under a collapsed manager, and is revealed.
    for (const query of ["?view=tree", `?view=table&collapsed=${root}`]) {
      stubScreen({ wide: true });
      stubHistory(`${PATH}${query}`);
      const { unmount } = renderWithIntl(
        <TeamViews
          {...data}
          notices={[{ kind: "outsidePeriod", tone: "warn", count: 1, first: last }]}
        />,
      );

      await userEvent.click(screen.getByRole("button", { name: "Ver" }));
      await vi.waitFor(() =>
        expect(
          document.querySelector(`[data-assignment="${last}"], [data-row="${last}"]`),
        ).toHaveFocus(),
      );
      unmount();
    }
  });

  it("offers the tree and the table as one named radio group", () => {
    open("");

    expect(screen.getByRole("radiogroup", { name: "Vista" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio").map((radio) => radio.textContent)).toEqual([
      "Árbol",
      "Tabla",
    ]);
  });

  it("floats the switch, from lg, under the bar: stacked over the tree, flat over the table", () => {
    const { unmount } = (() => {
      stubScreen({ wide: true });
      stubHistory(`${PATH}?view=tree`);
      return renderWithIntl(<TeamViews {...data} notices={[LOCKED]} />);
    })();
    const group = () => screen.getByRole("radiogroup", { name: "Vista" });
    // Hung from the bar's foot, so the notices above never cover it.
    expect(group().parentElement).toHaveClass("lg:absolute", "lg:top-full");
    expect(group().closest("[data-view-bar]")).toHaveClass("lg:relative");
    expect(group()).toHaveClass("lg:flex-col");
    unmount();

    open("?view=table");
    expect(group()).not.toHaveClass("lg:flex-col");
    // The table keeps room for it above its header, not at its end, so every column still fits.
    const view = table()!.closest("[data-team-view]");
    expect(view).toHaveClass("lg:pt-14");
    expect(view).not.toHaveClass("lg:pe-14");
  });

  it("stands the zoom below the view switch, from lg, in one column of tools (E-08)", () => {
    open("?view=tree");
    const column = screen.getByRole("radiogroup", { name: "Vista" }).parentElement!;
    const panel = screen
      .getByRole("group", { name: "Controles del lienzo" })
      .closest<HTMLElement>(".react-flow__panel")!;
    // The zoom's panel takes the column's line and starts below the switch, measured, not guessed.
    expect(column).toHaveClass("lg:end-4", "lg:flex-col");
    expect(column.className).not.toMatch(/\[/);
    expect(panel.style.right).toBe("1rem");
    expect(panel.style.margin).toBe("0px");
    expect(panel.style.top).toMatch(/^calc\(/);
  });

  it("keeps the zoom in the canvas, after the team, so Tab reaches the team first", async () => {
    const user = userEvent.setup();
    open("?view=tree");
    const zoom = screen.getByRole("group", { name: "Controles del lienzo" });
    expect(tree()).toContainElement(zoom);
    // Still the canvas's: a drop there is not a drop on the canvas.
    expect(zoom).toHaveAttribute("data-no-drop");

    option("Árbol").focus();
    await user.tab();
    expect(document.activeElement).toHaveAttribute("data-assignment");
  });

  it("leaves the zoom where React Flow puts it below lg, where the switch is in the bar", () => {
    open("?view=tree", { wide: false });
    const panel = screen
      .getByRole("group", { name: "Controles del lienzo" })
      .closest<HTMLElement>(".react-flow__panel")!;
    expect(panel.style.top).toBe("");
    expect(screen.getByRole("radiogroup", { name: "Vista" }).closest("[data-view-bar]")).not.toBe(
      null,
    );
  });

  it("has no zoom over the table", () => {
    open("?view=table");
    expect(screen.queryByRole("group", { name: "Controles del lienzo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Acercar" })).not.toBeInTheDocument();
  });

  it("shows the tree on a wide screen without a view in the URL", () => {
    open("");

    expect(tree()).toBeInTheDocument();
    expect(table()).not.toBeInTheDocument();
    expect(option("Árbol")).toBeChecked();
  });

  it("shows the table on a narrow screen without a view in the URL", () => {
    open("", { wide: false });

    expect(table()).toBeInTheDocument();
    expect(tree()).not.toBeInTheDocument();
    expect(option("Tabla")).toBeChecked();
  });

  it("keeps the default view once settled, when the screen crosses the breakpoint", () => {
    // Zooming to 200 % or turning a tablet must not unmount the view that has focus.
    const { screenSize } = open("");

    act(() => screenSize.resize(false));

    expect(tree()).toBeInTheDocument();
    expect(table()).not.toBeInTheDocument();
    expect(option("Árbol")).toBeChecked();
  });

  it("shows the view in the URL whatever the width", () => {
    open("?view=table");
    expect(table()).toBeInTheDocument();
    expect(tree()).not.toBeInTheDocument();
  });

  it("shows the tree from the URL on a narrow screen", () => {
    open("?view=tree", { wide: false });

    expect(tree()).toBeInTheDocument();
    expect(table()).not.toBeInTheDocument();
  });

  it("treats a view it does not know as absent", () => {
    open("?view=grid", { wide: false });

    expect(table()).toBeInTheDocument();
  });

  it("renders a placeholder until the width is known, and neither view", () => {
    stubScreen({ wide: true });
    stubHistory(PATH);

    const html = renderToString(
      <NextIntlClientProvider locale="es" messages={es} timeZone="Europe/Madrid">
        <TeamViews {...data} />
      </NextIntlClientProvider>,
    );

    expect(html).toContain("data-team-placeholder");
    expect(html).not.toContain("treegrid");
    expect(html).not.toContain("react-flow");
    expect(html).not.toContain('aria-checked="true"');
  });

  it("writes the chosen view in the URL, keeping the other parameters and the focus", async () => {
    const { replaceState } = open("?a=1&collapsed=pm#team");

    await userEvent.click(option("Tabla"));

    expect(lastUrl(replaceState)).toBe(`${PATH}?a=1&collapsed=pm&view=table#team`);
    expect(table()).toBeInTheDocument();
    expect(option("Tabla")).toHaveFocus();
    expect(option("Tabla")).toBeChecked();
  });

  it("chooses a view with the arrow keys, as a radio group does", async () => {
    const { replaceState } = open("");
    await userEvent.tab();
    expect(option("Árbol")).toHaveFocus();

    // A quick press: the key is up again before Radix moves the focus, a tick later.
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() => expect(option("Tabla")).toHaveFocus());

    expect(option("Tabla")).toHaveFocus();
    expect(option("Tabla")).toBeChecked();
    expect(table()).toBeInTheDocument();
    expect(lastUrl(replaceState)).toBe(`${PATH}?view=table`);
  });

  it("keeps the view when its option is chosen again", async () => {
    const { replaceState } = open("?view=tree");

    await userEvent.click(option("Árbol"));

    expect(replaceState).not.toHaveBeenCalled();
    expect(tree()).toBeInTheDocument();
  });

  it("reads the collapsed rows from the URL, dropping ids not in the team", () => {
    open("?view=table&collapsed=gone,pm");

    expect(bodyRows()).toHaveLength(1);
    expect(row("Project manager")).toHaveAttribute("aria-expanded", "false");
  });

  it("writes the collapsed rows in the URL and removes the parameter when none are", async () => {
    const { replaceState } = open("?view=table&a=1");
    await userEvent.tab();
    await userEvent.tab();
    expect(row("Project manager")).toHaveFocus();

    await userEvent.keyboard("{ArrowLeft}");
    expect(lastUrl(replaceState)).toBe(`${PATH}?view=table&a=1&collapsed=pm`);
    expect(bodyRows()).toHaveLength(1);

    await userEvent.keyboard("{ArrowRight}");
    expect(lastUrl(replaceState)).toBe(`${PATH}?view=table&a=1`);
    expect(bodyRows()).toHaveLength(4);
  });

  it("keeps up with fast keys while the URL catches up", async () => {
    const { replaceState } = open("?view=table", { deferred: true });
    await userEvent.tab();
    await userEvent.tab();
    expect(row("Project manager")).toHaveFocus();

    // Collapsing hides the reports at once: Down skips them and lands on the totals.
    await userEvent.keyboard("{ArrowLeft}{ArrowDown}");

    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByRole("rowheader", { name: "Total" }).closest("tr")).toHaveFocus();
    expect(lastUrl(replaceState)).toBe(`${PATH}?view=table&collapsed=pm`);
    act(() => replaceState.flush());
    expect(bodyRows()).toHaveLength(1);
  });

  it("writes every fast chevron click in the URL", async () => {
    const { replaceState } = open("?view=table", { deferred: true });
    const chevron = () => row("Project manager").querySelector<HTMLElement>("[data-toggle]")!;

    await userEvent.click(chevron());
    await userEvent.click(chevron());

    expect(bodyRows()).toHaveLength(4);
    expect(lastUrl(replaceState)).toBe(`${PATH}?view=table`);
  });

  it("expands the managers above the selection when switching to the table", async () => {
    const { replaceState } = open("?collapsed=pm");

    fireEvent.click(node(/^DevOps/));
    await userEvent.click(option("Tabla"));

    expect(row("Project manager")).toHaveAttribute("aria-expanded", "true");
    expect(row("DevOps engineer")).toHaveAttribute("aria-selected", "true");
    expect(row("DevOps engineer")).toHaveAttribute("tabindex", "0");
    expect(lastUrl(replaceState)).toBe(`${PATH}?view=table`);
  });

  it("forgets a selection that is no longer in the team", async () => {
    const { rerender } = open("");
    fireEvent.click(node(/^DevOps/));
    const smaller = guideTeam.filter(({ id }) => id !== "ops");
    const smallerLayout = layoutTeam(smaller);
    if (!smallerLayout.ok) throw new Error("expected a layout");

    rerender(
      <NextIntlClientProvider locale="es" messages={es} timeZone="Europe/Madrid">
        <TeamViews
          team={smaller.map(({ id, reportsTo }) => ({ id, reportsTo }))}
          nodes={smallerLayout.nodes}
          cards={assignmentCards(smaller, guideHours, guideSpan)}
        />
      </NextIntlClientProvider>,
    );

    expect(node(/^Project manager/)).toHaveAttribute("tabindex", "0");
    expect(screen.queryByRole("button", { current: true })).not.toBeInTheDocument();
    await userEvent.click(option("Tabla"));
    expect(row("Project manager")).toHaveAttribute("tabindex", "0");
    expect(screen.queryByRole("row", { selected: true })).not.toBeInTheDocument();
  });

  it("keeps the selection when switching views, both ways", async () => {
    open("");

    // A plain click: user-event's mousedown would start d3-zoom's pan, which jsdom cannot run.
    fireEvent.click(node(/^DevOps/));
    await userEvent.click(option("Tabla"));

    expect(row("DevOps engineer")).toHaveAttribute("aria-selected", "true");
    expect(row("DevOps engineer")).toHaveAttribute("tabindex", "0");
    expect(row("Project manager")).toHaveAttribute("aria-selected", "false");

    await userEvent.click(within(row("Tech lead")).getAllByRole("gridcell")[2]!);
    await userEvent.click(option("Árbol"));

    expect(node(/^Tech lead/)).toHaveAttribute("aria-current", "true");
    expect(node(/^Tech lead/)).toHaveAttribute("tabindex", "0");
  });

  it("names the views in English", () => {
    stubScreen({ wide: true });
    stubHistory(PATH);
    renderWithIntl(<TeamViews {...data} />, { locale: "en" });

    expect(screen.getByRole("radiogroup", { name: "View" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Tree" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Table" })).not.toBeChecked();
  });
});
