import { screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "@/test/render";

import {
  SCENARIO_PANEL_ID,
  ScenarioBar,
  ScenarioShell,
  ScenarioShellSkeleton,
} from "./scenario-shell";

const bar = (props: Partial<ComponentProps<typeof ScenarioBar>> = {}) => (
  <ScenarioBar crumbs={[{ label: "Plan A" }]} title="Plan A" {...props} />
);

describe("ScenarioShell", () => {
  it("lays out a header, the team and the summary, in that order", () => {
    renderWithIntl(<ScenarioShell bar={bar()} team={<p>tree</p>} summary={<p>ledger</p>} />);

    const header = screen.getByRole("region", { name: "Datos del escenario" });
    expect(within(header).getByRole("heading", { level: 1, name: "Plan A" })).toBeInTheDocument();
    const team = screen.getByRole("main", { name: "Equipo" });
    const summary = screen.getByRole("complementary", { name: "Resumen" });
    expect(within(team).getByText("tree")).toBeInTheDocument();
    expect(within(summary).getByText("ledger")).toBeInTheDocument();
    // Header, then team, then summary: the tab order of the canvas brief.
    expect(header.compareDocumentPosition(team) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(team.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("docks the bench after the team, inside the team's column, in a region of its own", () => {
    renderWithIntl(
      <ScenarioShell bar={null} bench={<p>people</p>} team={<p>tree</p>} summary={null} />,
    );

    const bench = screen.getByRole("complementary", { name: "Banquillo" });
    const team = screen.getByRole("main", { name: "Equipo" });
    expect(within(bench).getByText("people")).toBeInTheDocument();
    expect(bench).toHaveAttribute("tabindex", "0");
    // DOM order is the visual order: the team, then the bench docked under it.
    expect(team.compareDocumentPosition(bench) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bench.parentElement).toBe(team.parentElement);
  });

  it("has no bench without one", () => {
    renderWithIntl(<ScenarioShell bar={null} team={<p>tree</p>} summary={null} />);

    expect(screen.queryByRole("complementary", { name: "Banquillo" })).not.toBeInTheDocument();
  });

  it("lets the keyboard reach the summary, which scrolls in its own rail", () => {
    renderWithIntl(<ScenarioShell bar={null} team={null} summary={<p>ledger</p>} />);

    expect(screen.getByRole("complementary", { name: "Resumen" })).toHaveAttribute("tabindex", "0");
  });

  it("leaves the rail out of the tab order when its content holds controls, as the card's tabs", () => {
    renderWithIntl(
      <ScenarioShell bar={null} team={null} summary={<p>card</p>} summaryFocusable={false} />,
    );

    const rail = screen.getByRole("complementary", { name: "Resumen" });
    expect(rail).not.toHaveAttribute("tabindex");
    // The panel's toggle in the bar names it.
    expect(rail).toHaveAttribute("id", SCENARIO_PANEL_ID);
  });

  it("hides the rail, and gives its room to the team, when the panel is hidden (ADR 0017)", () => {
    renderWithIntl(<ScenarioShell bar={null} team={null} summary={<p>ledger</p>} />);

    const rail = screen.getByRole("complementary", { name: "Resumen" });
    expect(rail).toHaveClass("[:root[data-rail=hidden]_&]:md:hidden");
    // Two columns, the team and the rail: the bench has no column of its own any more.
    expect(rail.parentElement).toHaveClass(
      "md:grid-cols-[minmax(0,1fr)_clamp(17.5rem,22vw,20.625rem)]",
    );
    expect(rail.parentElement).toHaveClass(
      "[:root[data-rail=hidden]_&]:md:grid-cols-[minmax(0,1fr)_0]",
    );
  });

  it("puts the actions after the name, and is no banner: the sidebar is the page's", () => {
    renderWithIntl(
      <ScenarioShell
        bar={bar({ actions: <button type="button">Deshacer</button> })}
        team={null}
        summary={null}
      />,
    );

    const heading = screen.getByRole("heading", { level: 1, name: "Plan A" });
    const undo = screen.getByRole("button", { name: "Deshacer" });
    expect(heading.compareDocumentPosition(undo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // A header inside a named section is no banner.
    expect(heading.closest("section")).toHaveAccessibleName("Datos del escenario");
  });

  it("names its regions in the page's locale", () => {
    renderWithIntl(<ScenarioShell bar={null} team={null} summary={null} />, { locale: "en" });

    expect(screen.getByRole("main", { name: "Team" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Summary" })).toBeInTheDocument();
  });
});

describe("ScenarioShellSkeleton", () => {
  it("announces that the scenario is loading, once", () => {
    renderWithIntl(<ScenarioShellSkeleton />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando el escenario…");
  });

  it("keeps the shape of the page so nothing jumps when it loads", () => {
    renderWithIntl(<ScenarioShellSkeleton />);

    expect(screen.getByRole("status")).toHaveTextContent(/./);
    expect(screen.getByRole("complementary", { name: "Banquillo" })).toBeInTheDocument();
    expect(screen.getByRole("main", { name: "Equipo" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Resumen" })).toBeInTheDocument();
  });

  it("keeps no place for a bench on a page without one, as a revision's", () => {
    const { container, unmount } = renderWithIntl(<ScenarioShellSkeleton />);
    const docked = container.querySelectorAll("[data-slot=skeleton]").length;
    unmount();

    const without = renderWithIntl(<ScenarioShellSkeleton bench={false} />).container;
    expect(without.querySelectorAll("[data-slot=skeleton]")).toHaveLength(docked - 3);
  });
});
