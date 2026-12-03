import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { hoursBasis, ratesBasis } from "@/lib/scenarios/basis.fixtures";
import { seatId, team } from "@/lib/scenarios/change.fixtures";
import type { ScenarioBasis } from "@/lib/scenarios/scenario-view";
import type {
  RevisionRequest,
  SaveOutcome,
  SaveRequest,
  ScenarioStore,
} from "@/lib/scenarios/store";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";
import { StoreSpy } from "@/test/store-spy";

import { ScenarioEditor, ScenarioStoreProvider } from "./scenario-editor";
import { ScenarioRevision } from "./save-revision";
import { HISTORY_ID } from "@/components/revisions/history-id";

// docs/domain.md, "When one is made": «Guardar revisión» saves a revision of the scenario as the
// page shows it, with rate access only, and says which one it was.

type Send = (request: RevisionRequest) => Promise<unknown>;

const revision = (number: number, reused = false) => ({
  ok: true,
  version: 3,
  scenarioId: seatId(99),
  revision: { id: seatId(900 + number), number },
  reused,
});

function renderInEditor(
  basis: ScenarioBasis,
  send: Send = vi.fn(async () => revision(1)),
  {
    locale = "es",
    save = () => new Promise<SaveOutcome>(() => {}),
    variant,
    after,
  }: {
    locale?: "es" | "en";
    save?: (request: SaveRequest) => Promise<SaveOutcome>;
    variant?: "bar" | "box";
    after?: React.ReactNode;
  } = {},
) {
  const stores: ScenarioStore[] = [];
  renderWithIntl(
    <ScenarioStoreProvider>
      <ScenarioEditor scenarioId={seatId(99)} editing={{ basis, team, version: 3 }} save={save}>
        <ScenarioRevision send={send} variant={variant} />
        {after}
        <StoreSpy onStore={(store) => void stores.push(store)} />
      </ScenarioEditor>
    </ScenarioStoreProvider>,
    { locale },
  );
  const store = stores[0];
  if (!store) throw new Error("expected a store");
  return { store, send };
}

describe("ScenarioRevision", () => {
  it("saves a revision of the page's scenario and says its number", async () => {
    const { send } = renderInEditor(ratesBasis);
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3 });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 1 guardada"),
    );
  });

  it("says which revision is used again when nothing changed", async () => {
    renderInEditor(ratesBasis, async () => revision(4, true), { locale: "en" });
    await userEvent.setup().click(screen.getByRole("button", { name: "Save revision" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("No changes: revision 4 is used"),
    );
  });

  it("says the store's last answer, as the copy's page does after a first revision moved there", async () => {
    const { store } = renderInEditor(ratesBasis);
    act(() => {
      store.setState({ revisionNote: { answer: { ok: true, number: 1, reused: false }, seq: 1 } });
    });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 1 guardada"),
    );
  });

  it("says nothing more once the team changes", async () => {
    const { store } = renderInEditor(ratesBasis);
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 1 guardada"),
    );
    const [first] = team;
    if (!first) throw new Error("expected a team");
    act(() => {
      store.getState().dispatch({ type: "remove", id: first.id });
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("is not offered without rate access: a revision holds the scenario's money", () => {
    renderInEditor(hoursBasis);
    expect(screen.queryByRole("button", { name: "Guardar revisión" })).not.toBeInTheDocument();
  });

  it("is busy while the revision is on its way, and sends it once", async () => {
    let answer: (outcome: unknown) => void = () => {};
    const send = vi.fn(
      () =>
        new Promise<unknown>((resolve) => {
          answer = resolve;
        }),
    );
    renderInEditor(ratesBasis, send);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Guardar revisión" }));
    const button = screen.getByRole("button", { name: "Guardando revisión…" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    await user.click(button);
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => answer(revision(2)));
    expect(screen.getByRole("button", { name: "Guardar revisión" })).not.toHaveAttribute(
      "aria-disabled",
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 2 guardada"),
    );
  });

  it("saves the changes left first", async () => {
    const save = vi.fn(async () => ({ ok: true as const, version: 4, scenarioId: seatId(99) }));
    const send = vi.fn(async () => ({ ...revision(2), version: 4 }));
    const { store } = renderInEditor(ratesBasis, send, { save });
    const [first] = team;
    if (!first) throw new Error("expected a team");
    act(() => {
      store.getState().dispatch({ type: "remove", id: first.id });
    });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    expect(save).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 4 });
  });

  it.each([
    ["no-rate-access", "Guardar una revisión copia costes, y necesita acceso a tarifas."],
    ["conflict", "El escenario ha cambiado en otra pestaña. Recarga la página."],
    ["not-found", "Este escenario ya no existe. Recarga la página."],
    ["limit", "Hoy no se pueden crear más copias de la demo. Vuelve a intentarlo mañana."],
    ["invalid", "No se ha podido guardar la revisión. Vuelve a intentarlo."],
  ])("says why it was refused: %s", async (reason, message) => {
    renderInEditor(ratesBasis, async () => ({ ok: false, reason }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    expect(screen.getByRole("alert")).toHaveTextContent(message);
  });

  it("says the revision waits when the changes could not be saved", async () => {
    const send = vi.fn();
    const { store } = renderInEditor(ratesBasis, send, {
      save: async () => ({ ok: false, reason: "failed" }),
    });
    const [first] = team;
    if (!first) throw new Error("expected a team");
    act(() => {
      store.getState().dispatch({ type: "remove", id: first.id });
    });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se han podido guardar los cambios, así que la revisión tampoco.",
    );
  });

  it("has no axe violations", async () => {
    renderInEditor(ratesBasis);
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    await expectNoAxeViolations();
  });

  it("is an icon in the bar from lg, still named, and its answer floats a moment, then goes", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderInEditor(ratesBasis);
    const button = screen.getByRole("button", { name: "Guardar revisión" });
    expect(button).toHaveAttribute("title", "Guardar revisión");
    expect(button.querySelector("span")).toHaveClass("lg:sr-only");

    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(button);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 1 guardada"),
    );
    expect(screen.getByRole("status")).toHaveClass("absolute", "top-full");
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    vi.useRealTimers();
  });

  it("in a box, where the history starts, it is a named outline button that saves the same", async () => {
    const { send } = renderInEditor(ratesBasis, undefined, { variant: "box" });
    const button = screen.getByRole("button", { name: "Guardar revisión" });
    expect(button).toHaveAttribute("data-variant", "outline");
    expect(button).not.toHaveAttribute("title");
    expect(button.querySelector("span")).not.toHaveClass("lg:sr-only");

    await userEvent.setup().click(button);
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3 });
  });

  it("in a box, leaves the answer to the bar's button and moves the focus to the history", async () => {
    const { send } = renderInEditor(ratesBasis, undefined, {
      variant: "box",
      // The history the page shows once the revision is saved.
      after: <ol id={HISTORY_ID} tabIndex={-1} aria-label="Historial" />,
    });

    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));

    expect(send).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("list", { name: "Historial" })).toHaveFocus());
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps a refusal until it is dismissed, and gives the focus back to the button", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderInEditor(ratesBasis, async () => ({ ok: false, reason: "conflict" }));
    const button = screen.getByRole("button", { name: "Guardar revisión" });

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(button);
    expect(screen.getByRole("alert").parentElement).toHaveClass("absolute", "top-full");
    // A refusal is read at one's own pace (WCAG 2.2.1): it stays until it is dismissed.
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar el aviso" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    vi.useRealTimers();
  });
});
