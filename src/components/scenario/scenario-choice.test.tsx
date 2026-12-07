import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { hoursBasis, ratesBasis } from "@/lib/scenarios/basis.fixtures";
import { PM, SENIOR, developer, seatId, team } from "@/lib/scenarios/change.fixtures";
import type { Member } from "@/lib/scenarios/change";
import type { ScenarioBasis } from "@/lib/scenarios/scenario-view";
import type { ChoiceRequest, SaveOutcome, ScenarioStore } from "@/lib/scenarios/store";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";
import { StoreSpy } from "@/test/store-spy";

import { ScenarioChoice, type ScenarioChoiceProps } from "./scenario-choice";
import { ScenarioEditor, ScenarioStoreProvider } from "./scenario-editor";

// docs/domain.md, "Choosing a scenario", and the design system's D-03 and D-04: the header's
// choice, with rate access only, confirmed in a dialog that faces the revision that leaves with the
// result that enters and says what its revision keeps; unchoosing says what stays and what changes.

const never = () => new Promise<SaveOutcome>(() => {});

type Send = (request: ChoiceRequest) => Promise<unknown>;
type Preview = ScenarioChoiceProps["preview"];

const nobodyLeaves: Preview = async () => ({ ok: true, leaving: null });

const answered: Send = async (request) => ({
  ok: true,
  version: request.baseVersion + 1,
  scenarioId: request.scenarioId,
});

function renderChoice({
  basis = ratesBasis,
  send = vi.fn(answered),
  preview = vi.fn(nobodyLeaves),
  team: members = team,
  locale = "es",
  placement,
}: {
  basis?: ScenarioBasis;
  send?: Send;
  preview?: Preview;
  team?: Member[];
  locale?: "es" | "en";
  placement?: "box" | "notice";
} = {}) {
  const stores: ScenarioStore[] = [];
  renderWithIntl(
    <ScenarioStoreProvider>
      <ScenarioEditor
        scenarioId={seatId(99)}
        editing={{ basis, team: members, version: 3 }}
        save={never}
      >
        <ScenarioChoice
          scenarioId={seatId(99)}
          preview={preview}
          send={send}
          placement={placement}
        />
        <StoreSpy onStore={(store) => void stores.push(store)} />
      </ScenarioEditor>
    </ScenarioStoreProvider>,
    { locale },
  );
  const store = stores[0];
  if (!store) throw new Error("expected a store");
  return { store, send, preview, user: userEvent.setup() };
}

const chosen = (basis: ScenarioBasis): ScenarioBasis => ({
  ...basis,
  scenario: { ...basis.scenario, chosen: true },
});

/** The basis with no rate for `categoryIds`. */
const withoutRates = (categoryIds: string[]): ScenarioBasis =>
  ratesBasis.engine.rateAccess
    ? {
        ...ratesBasis,
        engine: {
          ...ratesBasis.engine,
          input: {
            ...ratesBasis.engine.input,
            rates: ratesBasis.engine.input.rates.filter(
              (rate) => !categoryIds.includes(rate.categoryId),
            ),
          },
        },
      }
    : ratesBasis;

const chooseButton = () => screen.getByRole("button", { name: "Elegir escenario" });

describe("ScenarioChoice", () => {
  it("offers nothing without rate access", () => {
    renderChoice({ basis: hoursBasis });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("chooses the scenario once confirmed, with the version the page shows", async () => {
    const { store, send, user } = renderChoice();
    await user.click(chooseButton());
    const dialog = screen.getByRole("dialog", { name: "¿Elegir «Plan A» para Project 1?" });
    expect(dialog).toHaveAccessibleDescription(
      "Es el equipo con el que te comprometes en Project 1.",
    );
    // The first choice of the project: only the result that enters, as the rail shows it.
    expect(within(dialog).queryByText("Deja de ser la elegida")).toBeNull();
    expect(within(dialog).getByText("Pasa a ser la elegida").parentElement).toHaveTextContent(
      /Plan A.*€/,
    );
    // Two categories, three people and two open roles (change.fixtures.ts).
    expect(
      within(dialog)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Se guarda una revisión de «Plan A», o se usa de nuevo la última si nada ha cambiado, con el coste y la tarifa de venta de hoy de sus 2 categorías, el overhead, el buffer, la disponibilidad, el precio, el periodo y los costes extra: si cambian después, ya no mueven «Plan A». Solo el margen objetivo sigue juzgando su color.",
      "El equipo queda bloqueado: para cambiarlo, quita la elección.",
      "Sus 3 personas pasan a contar como ocupadas en este proyecto.",
    ]);
    await expectNoAxeViolations();
    await user.click(within(dialog).getByRole("button", { name: "Elegir escenario" }));

    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3, chosen: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(store.getState().basis.scenario.chosen).toBe(true);
    // The focus goes back to the button, whose name now says what it does next, and a status
    // says the choice was made.
    expect(screen.getByRole("button", { name: "Quitar la elección" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Se ha elegido «Plan A».");
  });

  it("gives the focus back on the copy's page after the first choice moved there", async () => {
    let move = () => {};
    function Pages() {
      const [copy, setCopy] = useState(false);
      move = () => setCopy(true);
      // The section keeps the provider; the page under it is a new one at the copy's id.
      return copy ? (
        <ScenarioEditor
          key="copy"
          scenarioId={seatId(98)}
          editing={{ basis: chosen(ratesBasis), team, version: 2 }}
          save={never}
        >
          <ScenarioChoice scenarioId={seatId(98)} preview={nobodyLeaves} send={answered} />
        </ScenarioEditor>
      ) : (
        <ScenarioEditor
          key="template"
          scenarioId={seatId(99)}
          editing={{ basis: ratesBasis, team, version: 1 }}
          save={never}
        >
          <ScenarioChoice
            scenarioId={seatId(99)}
            preview={nobodyLeaves}
            send={async () => {
              // As the action answers, with the copy's ids, the page moves to the copy.
              setTimeout(move);
              return {
                ok: true,
                version: 2,
                scenarioId: seatId(98),
                renamed: { [seatId(99)]: seatId(98) },
              };
            }}
          />
        </ScenarioEditor>
      );
    }
    const user = userEvent.setup();
    renderWithIntl(
      <ScenarioStoreProvider>
        <Pages />
      </ScenarioStoreProvider>,
    );
    await user.click(chooseButton());
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Elegir escenario" }),
    );
    expect(screen.getByRole("button", { name: "Quitar la elección" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Se ha elegido «Plan A».");
  });

  it("cannot be chosen with an empty team, and says when it can", async () => {
    const { send, user } = renderChoice({ team: [] });

    const button = chooseButton();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription("Se podrá elegir cuando haya alguien en el equipo.");
    await user.click(button);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
    await expectNoAxeViolations();
  });

  it("speaks English under /en", async () => {
    const { user } = renderChoice({ locale: "en" });
    await user.click(screen.getByRole("button", { name: "Choose scenario" }));

    const dialog = screen.getByRole("dialog", { name: "Choose “Plan A” for Project 1?" });
    expect(dialog).toHaveTextContent("Its 3 people count as busy on this project.");
  });

  it("faces the project's chosen revision, which leaves, with the result that enters", async () => {
    let answer: (value: Awaited<ReturnType<Preview>>) => void = () => {};
    const preview = vi.fn<Preview>(() => new Promise((resolve) => (answer = resolve)));
    const { user } = renderChoice({
      basis: { ...ratesBasis, scenario: { ...ratesBasis.scenario, otherChosen: "Plan B" } },
      preview,
    });
    await user.click(chooseButton());
    const dialog = within(screen.getByRole("dialog"));
    expect(preview).toHaveBeenCalledWith({ scenarioId: seatId(99) });
    const leaving = () => dialog.getByText("Deja de ser la elegida").parentElement;
    expect(leaving()).toHaveTextContent("Plan BLeyendo su margen…");

    await act(async () =>
      answer({
        ok: true,
        leaving: {
          scenario: { id: seatId(97), name: "Plan B" },
          number: 2,
          netMarginCents: 2_940_000,
          netMarginBasisPoints: 2450,
          status: "amber",
        },
      }),
    );
    expect(leaving()?.textContent?.replace(/\s/g, " ")).toBe(
      "Deja de ser la elegidaPlan B · revisión 229.400 € · 24,5 %Bajo objetivo",
    );
    await expectNoAxeViolations();
  });

  it("still chooses when the revision that leaves cannot be read", async () => {
    const { send, user } = renderChoice({
      basis: { ...ratesBasis, scenario: { ...ratesBasis.scenario, otherChosen: "Plan B" } },
      preview: async () => ({ ok: false, reason: "failed" }),
    });
    await user.click(chooseButton());
    const dialog = within(screen.getByRole("dialog"));
    expect(await dialog.findByText("No se ha podido leer su margen.")).toBeTruthy();
    await user.click(dialog.getByRole("button", { name: "Elegir escenario" }));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("reads no revision that leaves when no other scenario is chosen", async () => {
    const { preview, user } = renderChoice();
    await user.click(chooseButton());
    expect(preview).not.toHaveBeenCalled();
  });

  it("unchooses a chosen scenario once confirmed", async () => {
    const { store, send, user } = renderChoice({ basis: chosen(ratesBasis) });
    await user.click(screen.getByRole("button", { name: "Quitar la elección" }));
    const dialog = screen.getByRole("dialog", { name: "¿Quitar la elección de «Plan A»?" });
    expect(dialog).toHaveAccessibleDescription("Project 1 se queda sin escenario elegido.");
    // Not a danger: what stays and what changes, in rows.
    expect(
      within(dialog)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Se conservaSu revisión, con su equipo y su resultado.",
      "CambiaEl equipo vuelve a poder editarse, con los costes de hoy.",
      "CambiaSus 3 personas dejan de contar como ocupadas en este proyecto.",
    ]);
    await expectNoAxeViolations();
    await user.click(within(dialog).getByRole("button", { name: "Quitar la elección" }));
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3, chosen: false });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // The page loads its basis with the current values, and only then is it unchosen.
    act(() => store.getState().adopt(ratesBasis));
    expect(chooseButton()).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Se ha quitado la elección de «Plan A».");
  });

  it("unchooses from a team notice too, leaving it to the box to say so", async () => {
    const { store, send, user } = renderChoice({ basis: chosen(ratesBasis), placement: "notice" });
    const button = screen.getByRole("button", { name: "Quitar la elección" });
    expect(button).toHaveClass("pointer-coarse:min-h-11");
    await user.click(button);
    const dialog = screen.getByRole("dialog", { name: "¿Quitar la elección de «Plan A»?" });
    await user.click(within(dialog).getByRole("button", { name: "Quitar la elección" }));
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3, chosen: false });
    act(() => store.getState().adopt(ratesBasis));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("says unchoosing a team of open roles only frees no one", async () => {
    const { user } = renderChoice({
      basis: chosen(ratesBasis),
      team: team
        .filter((member) => member.personId === null)
        .map((member) => ({ ...member, reportsTo: null })),
    });
    await user.click(screen.getByRole("button", { name: "Quitar la elección" }));
    expect(within(screen.getByRole("dialog")).getAllByRole("listitem")[2]).toHaveTextContent(
      "Se conservaNadie deja de estar ocupado: su equipo son solo vacantes.",
    );
  });

  it("changes nothing when cancelled", async () => {
    const { send, user } = renderChoice();
    await user.click(chooseButton());
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
    expect(chooseButton()).toHaveFocus();
  });

  it("explains that a category without a rate cannot be chosen, offering no confirmation", async () => {
    const { send, user } = renderChoice({ basis: withoutRates([PM]) });
    await user.click(chooseButton());
    // The title asks nothing, since there is nothing to confirm.
    const dialog = screen.getByRole("dialog", { name: "No se puede elegir «Plan A»" });
    expect(dialog).toHaveAccessibleDescription(
      "Falta el coste de Project Manager, así que su coste de personal no se puede calcular.",
    );
    expect(within(dialog).queryByRole("button", { name: "Elegir escenario" })).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it("names every category without a rate", async () => {
    const { user } = renderChoice({ basis: withoutRates([PM, SENIOR]) });
    await user.click(chooseButton());
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
      "Faltan los costes de Senior Developer y Project Manager, así que su coste de personal no se puede calcular.",
    );
  });

  it("waits for the changes to be saved before choosing", async () => {
    const { store, send, user } = renderChoice();
    act(() => {
      store.getState().dispatch({ type: "edit", id: developer.id, set: { allocation: 50 } });
    });
    await user.click(chooseButton());
    const confirm = within(screen.getByRole("dialog")).getByRole("button", {
      name: "Elegir escenario",
    });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    expect(confirm).toHaveAccessibleDescription(
      "Los cambios aún no se han guardado: podrás continuar en cuanto se guarden.",
    );
    await user.click(confirm);
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    [
      "failed",
      "No se han podido guardar los cambios: reinténtalo desde la cabecera para continuar.",
    ],
    ["conflict", "Esta página ya no puede guardar cambios: recárgala para continuar."],
    ["limit", "Hoy no se pueden crear más copias de la demo. Vuelve a intentarlo mañana."],
  ] as const)("says what to do when saving stopped (%s)", async (saveStatus, message) => {
    const { store, user } = renderChoice();
    act(() => store.setState({ saveStatus }));
    await user.click(chooseButton());
    const confirm = within(screen.getByRole("dialog")).getByRole("button", {
      name: "Elegir escenario",
    });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    expect(confirm).toHaveAccessibleDescription(message);
  });

  it.each([
    ["missing-rate", "No se puede elegir: a una categoría del equipo le falta el coste."],
    [
      "outside-calendar",
      "No se puede elegir: hay fechas del equipo fuera de los años del calendario.",
    ],
    ["limit", "Hoy no se pueden crear más copias de la demo. Vuelve a intentarlo mañana."],
    ["conflict", "El escenario ha cambiado en otra pestaña. Recarga la página."],
    ["failed", "No se ha podido guardar la elección. Vuelve a intentarlo."],
    ["no-change", "El escenario ha cambiado en otra pestaña. Recarga la página."],
  ])("says why the server refused (%s), keeping the dialog open", async (reason, message) => {
    const { user } = renderChoice({ send: async () => ({ ok: false, reason }) });
    await user.click(chooseButton());
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Elegir escenario" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(message);
  });

  it("shows the choice on its way and refuses a second click", async () => {
    let answer: (outcome: unknown) => void = () => {};
    const send = vi.fn(
      () =>
        new Promise<unknown>((resolve) => {
          answer = resolve;
        }),
    );
    const { user } = renderChoice({ send });
    await user.click(chooseButton());
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Elegir escenario" }));
    const busy = within(dialog).getByRole("button", { name: "Eligiendo…" });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await user.click(busy);
    await user.keyboard("{Escape}");
    expect(send).toHaveBeenCalledTimes(1);
    expect(dialog).toBeInTheDocument();
    await act(async () => answer({ ok: true, version: 4, scenarioId: seatId(99) }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
