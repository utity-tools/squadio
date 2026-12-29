import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Bench } from "@/components/bench/bench";
import { buildRevision } from "@/lib/revisions/build-revision";
import { revisionSourceOf } from "@/lib/revisions/revision-source";
import { hoursBasis, ratesBasis } from "@/lib/scenarios/basis.fixtures";
import { developer, seatId, team } from "@/lib/scenarios/change.fixtures";
import type { ScenarioBasis } from "@/lib/scenarios/scenario-view";
import type { SaveOutcome, ScenarioStore } from "@/lib/scenarios/store";
import { stubHistory, stubScreen } from "@/test/navigation";
import { stubReactFlowLayout } from "@/test/react-flow";
import { renderWithIntl } from "@/test/render";
import { StoreSpy } from "@/test/store-spy";

import { ScenarioEditor, ScenarioStoreProvider } from "./scenario-editor";
import { ScenarioNameBar, ScenarioCard } from "./scenario-card";
import { ScenarioDecision } from "./scenario-decision";
import { LiveScenarioSummary, LiveScenarioTeam } from "./scenario-live";

// The tree at once, not downloaded on demand (lazy-tree.test.tsx covers that).
vi.mock(
  "@/components/team-tree/lazy-team-canvas",
  () => import("@/components/team-tree/team-canvas"),
);
vi.mock("@/components/team-views/editor-width", () => import("@/test/editor-width"));
vi.mock("next/navigation", () => import("@/test/navigation"));

stubReactFlowLayout();

beforeEach(() => {
  stubScreen({ wide: false });
  stubHistory("/scenarios/plan?view=table");
});

const never = () => new Promise<SaveOutcome>(() => {});

function renderPage(
  basis: ScenarioBasis,
  { readOnly = false, bench = false, alternative = false, query = "" } = {},
) {
  const stores: ScenarioStore[] = [];
  const view = renderWithIntl(
    <ScenarioStoreProvider>
      <ScenarioEditor
        scenarioId={seatId(99)}
        editing={{ basis, team, version: 1 }}
        save={never}
        readOnly={readOnly}
      >
        <ScenarioNameBar alternative={alternative} query={query} />
        <ScenarioCard
          decision={<ScenarioDecision />}
          result={<LiveScenarioSummary />}
          history={null}
        />
        <LiveScenarioTeam />
        {bench && <Bench day="2026-10-29" />}
        <StoreSpy
          onStore={(found) => {
            stores.push(found);
          }}
        />
      </ScenarioEditor>
    </ScenarioStoreProvider>,
  );
  const store = stores[0];
  if (!store) throw new Error("expected a store");
  return { ...view, store };
}

describe("the live scenario regions", () => {
  it("draw the bar's name, the card, the team and the summary from the store", () => {
    renderPage(ratesBasis);
    // One h1, the bar's: the card's panel can be hidden.
    expect(screen.getByRole("heading", { level: 1, name: "Plan A" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Project 1" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/projects\//),
    );
    expect(screen.getByRole("group", { name: "Plan A" })).toBeInTheDocument();
    expect(screen.getByRole("treegrid")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Margen neto" })).toBeInTheDocument();
  });

  it("show the scenario's state beside its name in the bar (E-01)", () => {
    renderPage(ratesBasis);
    const name = screen.getByRole("heading", { level: 1, name: "Plan A" });
    expect(name.nextElementSibling).toHaveTextContent("Borrador");
  });

  it("lead back to the project in the view the page is seen with", () => {
    renderPage(ratesBasis, { query: "?access=none" });
    expect(screen.getByRole("link", { name: "Project 1" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\?access=none$/),
    );
  });

  it("say an alternative is one, in the bar", () => {
    renderPage(ratesBasis, { alternative: true });
    const name = screen.getByRole("heading", { level: 1, name: "Plan A" });
    expect(name.nextElementSibling).toHaveTextContent("Alternativa");
  });

  it("leave the summary's heading to screen readers: the card's «Resultado» tab names it", () => {
    renderPage(ratesBasis);
    expect(screen.getByRole("heading", { level: 2, name: "Resultado" })).toHaveClass("sr-only");
  });

  it("recalculate the summary after each change", () => {
    const { store } = renderPage(ratesBasis);
    const margin = () => screen.getByRole("region", { name: "Margen neto" }).textContent;
    const before = margin();
    act(() => {
      store.getState().dispatch({ type: "edit", id: developer.id, set: { allocation: 50 } });
    });
    expect(margin()).not.toBe(before);
  });

  it("show no money without rate access", () => {
    const { container } = renderPage(hoursBasis);
    expect(screen.getByRole("region", { name: "Equipo y horas" })).toBeInTheDocument();
    expect(container.textContent).not.toContain("€");
  });

  describe("on a chosen scenario", () => {
    const chosen = (basis: ScenarioBasis): ScenarioBasis => ({
      ...basis,
      scenario: { ...basis.scenario, chosen: true },
    });

    // docs/domain.md, "Choosing a revision": its page shows the revision it points at.
    const revision = buildRevision(revisionSourceOf(ratesBasis, team));
    const withRevision = (basis: ScenarioBasis): ScenarioBasis => ({
      ...chosen(basis),
      chosenRevision: {
        id: "revision-1",
        number: 1,
        view: basis.engine.rateAccess
          ? { ...revision, targetMarginBasisPoints: 2_500, smallCategories: [] }
          : { open: revision.open, restricted: null },
      },
    });

    it.each([
      ["with rate access", ratesBasis],
      ["without rate access", hoursBasis],
    ])("say its team is locked and shows the chosen revision %s", (_, basis) => {
      renderPage(withRevision(basis));
      expect(screen.getByText("Equipo bloqueado: muestra la revisión elegida.")).toBeVisible();
    });
  });

  // ADR 0015: a viewer reads the team and edits nothing, even on a wide screen.
  describe("for a viewer", () => {
    beforeEach(() => {
      stubScreen({ wide: true });
    });

    it("lets an editor add to the team on a wide screen", () => {
      renderPage(hoursBasis);
      expect(screen.getByRole("button", { name: "Añadir al equipo…" })).toBeVisible();
    });

    it("puts «Añadir al equipo…» at the end of the bench's row, in a large editor", () => {
      renderPage(hoursBasis, { bench: true });
      const add = screen.getByRole("button", { name: "Añadir al equipo…" });
      expect(add.closest("[data-bench-actions]")).not.toBeNull();
      // The views' bar keeps only the switch.
      expect(screen.getAllByRole("button", { name: "Añadir al equipo…" })).toHaveLength(1);
    });

    it("keeps «Añadir al equipo…» in the views' bar where there is no bench", () => {
      renderPage(hoursBasis);
      const add = screen.getByRole("button", { name: "Añadir al equipo…" });
      expect(add.closest("[data-bench-actions]")).toBeNull();
    });

    it("lock the team, say why, and offer nothing to change it", () => {
      renderPage(hoursBasis, { readOnly: true });
      expect(screen.getByText("Solo lectura: tu rol es de lector.")).toBeVisible();
      expect(screen.queryByRole("button", { name: "Añadir al equipo…" })).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Equipo y horas" })).toBeInTheDocument();
    });

    it("say it is read only on a chosen scenario too", () => {
      renderPage(
        { ...hoursBasis, scenario: { ...hoursBasis.scenario, chosen: true } },
        { readOnly: true },
      );
      expect(screen.getByText("Solo lectura: tu rol es de lector.")).toBeVisible();
    });
  });
});
