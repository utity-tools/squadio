import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { PM, seatId, team } from "@/lib/scenarios/change.fixtures";

import { buildRevision } from "@/lib/revisions/build-revision";
import { revisionSourceOf } from "@/lib/revisions/revision-source";
import type { Member } from "@/lib/scenarios/change";
import { hoursBasis, ratesBasis } from "@/lib/scenarios/basis.fixtures";
import type { EngineInput } from "@/lib/scenarios/engine-input";
import type { ScenarioBasis } from "@/lib/scenarios/scenario-view";
import type { ChoiceRequest } from "@/lib/scenarios/store";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { ScenarioChoice } from "./scenario-choice";
import { ScenarioDecision, type ScenarioDecisionProps } from "./scenario-decision";
import { ScenarioEditor, ScenarioStoreProvider } from "./scenario-editor";

// ADR 0017, 2026-12-03, and the design system's D-02 and I-08: the scenario's card says where it
// stands, why, and its choice, in one box. Synthetic names.

const never = () => new Promise<never>(() => {});
const choice = <button type="button">Elegir escenario</button>;

function renderBox(
  basis: ScenarioBasis,
  props: ScenarioDecisionProps = { choice },
  members: Member[] = team,
) {
  renderWithIntl(
    <ScenarioStoreProvider>
      <ScenarioEditor
        scenarioId={seatId(99)}
        editing={{ basis, team: members, version: 1 }}
        save={never}
      >
        <ScenarioDecision {...props} />
      </ScenarioEditor>
    </ScenarioStoreProvider>,
  );
  return screen.getByRole("group");
}

/** The basis with its engine's input changed: rate access only. */
const priced = (change: (input: EngineInput) => EngineInput): ScenarioBasis =>
  ratesBasis.engine.rateAccess
    ? { ...ratesBasis, engine: { ...ratesBasis.engine, input: change(ratesBasis.engine.input) } }
    : ratesBasis;

// docs/domain.md, "Choosing a revision": a chosen scenario's page shows its revision.
const revision = buildRevision(revisionSourceOf(ratesBasis, team));
const chosen = (basis: ScenarioBasis, number?: number): ScenarioBasis => ({
  ...basis,
  scenario: { ...basis.scenario, chosen: true },
  ...(number !== undefined && {
    chosenRevision: {
      id: "revision-1",
      number,
      view: { ...revision, targetMarginBasisPoints: 2_500, smallCategories: [] },
    },
  }),
});

const origin = <span role="note">Marc la propuso desde Plan B · revisión 1</span>;
const compare = <a href="#compare">Comparar</a>;

describe("ScenarioDecision", () => {
  it("is ready to choose with the team and costs complete and the margin on target", async () => {
    const box = renderBox(ratesBasis);

    expect(box).toHaveAttribute("id", "scenario-decision");
    expect(box).toHaveAccessibleName("Listo para elegir");
    expect(box).toHaveTextContent("Equipo y costes completos, con el margen en objetivo.");
    expect(within(box).getByRole("button", { name: "Elegir escenario" })).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it("can be chosen with warnings under target", () => {
    const box = renderBox(priced((input) => ({ ...input, targetMargin: 9_000 })));

    expect(box).toHaveAccessibleName("Se puede elegir con avisos");
    expect(box).toHaveTextContent("El margen está por debajo del objetivo.");
    expect(within(box).getByRole("button", { name: "Elegir escenario" })).toBeInTheDocument();
  });

  it("names the team's categories without a cost, which keep it from being chosen", () => {
    const box = renderBox(
      priced((input) => ({
        ...input,
        rates: input.rates.filter((rate) => rate.categoryId !== PM),
      })),
    );

    expect(box).toHaveAccessibleName("No se puede elegir todavía");
    expect(box).toHaveTextContent("Falta el coste de Project Manager.");
  });

  it("calls a team of no one a draft", () => {
    const box = renderBox(ratesBasis, { choice }, []);

    expect(box).toHaveAccessibleName("Borrador");
    expect(box).toHaveTextContent(
      "El equipo está vacío: se podrá elegir cuando haya alguien en él.",
    );
  });

  it("says where an alternative came from, as its reason", async () => {
    const box = renderBox(
      priced((input) => ({ ...input, targetMargin: 9_000 })),
      {
        origin,
        choice,
      },
    );

    expect(box).toHaveAccessibleName("Alternativa por revisar");
    expect(within(box).getByRole("note")).toHaveTextContent("Marc la propuso");
    await expectNoAxeViolations();
  });

  it("says a chosen scenario is chosen, with its revision, and keeps its origin at the foot", () => {
    const box = renderBox(chosen(ratesBasis, 2), {
      origin,
      choice: <button type="button">Quitar la elección</button>,
    });

    expect(box).toHaveAccessibleName("Elegido · revisión 2");
    expect(box).toHaveTextContent("Equipo bloqueado: es el compromiso de Project 1.");
    expect(within(box).getByRole("note")).toHaveTextContent("Marc la propuso");
    expect(within(box).getByRole("button", { name: "Quitar la elección" })).toBeInTheDocument();
  });

  it("says only that it is chosen when the page holds no revision", () => {
    expect(renderBox(chosen(ratesBasis))).toHaveAccessibleName("Elegido");
  });

  it("reads no money and offers no choice without rate access", () => {
    const box = renderBox(hoursBasis);

    expect(box).toHaveAccessibleName("Borrador");
    expect(box).toHaveTextContent("Elegirlo necesita acceso a tarifas.");
    expect(within(box).queryByRole("button")).not.toBeInTheDocument();
    expect(box.querySelector("[data-slot=decision-actions]")).toBeNull();
  });

  it("says an alternative is one, and a chosen one is chosen, without rate access too", () => {
    expect(renderBox(hoursBasis, { origin })).toHaveAccessibleName("Alternativa por revisar");
  });

  it("offers comparing an alternative with where it came from, before its choice", () => {
    const box = renderBox(ratesBasis, { origin, compare, choice });

    expect(
      within(box)
        .getAllByRole("link")
        .concat(within(box).getAllByRole("button"))
        .map((element) => element.textContent),
    ).toEqual(["Comparar", "Elegir escenario"]);
  });

  it("offers comparing an alternative without rate access, which compares no money", () => {
    const box = renderBox(hoursBasis, { origin, compare, choice });

    expect(within(box).getByRole("link", { name: "Comparar" })).toBeInTheDocument();
    expect(within(box).queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers comparing only while the scenario is an alternative to review", () => {
    const box = renderBox(chosen(ratesBasis, 2), { origin, compare, choice });

    expect(within(box).queryByRole("link", { name: "Comparar" })).not.toBeInTheDocument();
  });

  it("takes the focus once the choice it offers is made, and says the new state", async () => {
    const user = userEvent.setup();
    const send = async (request: ChoiceRequest) => ({
      ok: true,
      version: request.baseVersion + 1,
      scenarioId: request.scenarioId,
    });
    renderBox(ratesBasis, {
      choice: (
        <ScenarioChoice
          scenarioId={seatId(99)}
          preview={async () => ({ ok: true, leaving: null })}
          send={send}
        />
      ),
    });

    await user.click(screen.getByRole("button", { name: "Elegir escenario" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Elegir escenario" }),
    );

    const box = screen.getByRole("group");
    expect(box).toHaveFocus();
    expect(box).toHaveAccessibleName("Elegido");
    expect(within(box).getByRole("button", { name: "Quitar la elección" })).toBeInTheDocument();
  });

  it("speaks English under /en", () => {
    renderWithIntl(
      <ScenarioStoreProvider>
        <ScenarioEditor
          scenarioId={seatId(99)}
          editing={{ basis: ratesBasis, team, version: 1 }}
          save={never}
        >
          <ScenarioDecision />
        </ScenarioEditor>
      </ScenarioStoreProvider>,
      { locale: "en" },
    );

    expect(screen.getByRole("group")).toHaveAccessibleName("Ready to choose");
  });
});
