import { act, screen, waitFor, within } from "@testing-library/react";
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
import {
  type RevisionPreviewAnswer,
  type RevisionPreviewRequest,
  ScenarioRevision,
} from "./save-revision";
import { HISTORY_ID } from "@/components/revisions/history-id";

// docs/domain.md, "When one is made", and the design system's D-05: «Guardar revisión» first reads
// the latest revision; it says when nothing changed, or asks to confirm the revision it would make
// next to the latest. It saves the scenario as the page shows it, with rate access only, and says
// which revision it was.

type Send = (request: RevisionRequest) => Promise<unknown>;
type Preview = (request: RevisionPreviewRequest) => Promise<RevisionPreviewAnswer>;

/** The latest revision as the preview reads it: revision 2, with 38,000 € at 31.7%. */
const latestOf = (number = 2) => ({
  scenario: { id: seatId(99), name: "Plan A" },
  number,
  netMarginCents: 3_800_000,
  netMarginBasisPoints: 3170,
  status: "green" as const,
});

const changed: Preview = async () => ({ ok: true, next: 3, latest: latestOf(), same: false });

const revision = (number: number, reused = false) => ({
  ok: true,
  version: 3,
  scenarioId: seatId(99),
  revision: { id: seatId(900 + number), number },
  reused,
});

function renderInEditor(
  basis: ScenarioBasis,
  send: Send = vi.fn(async () => revision(3)),
  {
    locale = "es",
    save = () => new Promise<SaveOutcome>(() => {}),
    preview = vi.fn(changed),
    variant,
    after,
  }: {
    locale?: "es" | "en";
    save?: (request: SaveRequest) => Promise<SaveOutcome>;
    preview?: Preview;
    variant?: "bar" | "box";
    after?: React.ReactNode;
  } = {},
) {
  const stores: ScenarioStore[] = [];
  renderWithIntl(
    <ScenarioStoreProvider>
      <ScenarioEditor scenarioId={seatId(99)} editing={{ basis, team, version: 3 }} save={save}>
        <ScenarioRevision send={send} preview={preview} variant={variant} />
        {after}
        <StoreSpy onStore={(store) => void stores.push(store)} />
      </ScenarioEditor>
    </ScenarioStoreProvider>,
    { locale },
  );
  const store = stores[0];
  if (!store) throw new Error("expected a store");
  return { store, send, preview };
}

/** Opens the confirmation and confirms it. */
async function saveConfirmed(user = userEvent.setup(), name = "Guardar la revisión 3") {
  await user.click(screen.getByRole("button", { name: /^(Guardar revisión|Save revision)$/ }));
  const dialog = await screen.findByRole("dialog", { name });
  await user.click(within(dialog).getByRole("button", { name }));
  return dialog;
}

describe("ScenarioRevision", () => {
  it("reads the latest revision, then asks to confirm the one it would make next to it", async () => {
    const { send, preview } = renderInEditor(ratesBasis);
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));

    expect(preview).toHaveBeenCalledWith({ scenarioId: seatId(99) });
    const dialog = await screen.findByRole("dialog", { name: "Guardar la revisión 3" });
    expect(dialog).toHaveAccessibleDescription(
      "Una foto del equipo, los costes y el resultado de ahora. No cambia nunca.",
    );
    const [latest, now] = within(dialog).getAllByText(/^(Última|Ahora)$/);
    expect(latest?.parentElement).toHaveTextContent(/^ÚltimaRevisión 238\.000 € · 31,7 %/);
    // The one it would make holds the result the page shows.
    expect(now?.parentElement).toHaveTextContent(/^AhoraRevisión 3\S.*€/);
    expect(send).not.toHaveBeenCalled();
  });

  it("saves the revision once confirmed, closes, and says its number", async () => {
    const { send } = renderInEditor(ratesBasis);
    await saveConfirmed();
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3 });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 3 guardada"),
    );
  });

  it("saves nothing when cancelled, and gives the focus back to the button", async () => {
    const { send } = renderInEditor(ratesBasis);
    const user = userEvent.setup();
    const button = screen.getByRole("button", { name: "Guardar revisión" });
    await user.click(button);
    await user.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it("asks for the first revision with no latest one beside it", async () => {
    renderInEditor(ratesBasis, undefined, {
      locale: "en",
      preview: async () => ({ ok: true, next: 1, latest: null, same: false }),
    });
    await userEvent.setup().click(screen.getByRole("button", { name: "Save revision" }));
    const dialog = await screen.findByRole("dialog", { name: "Save revision 1" });
    expect(within(dialog).queryByText("Latest")).not.toBeInTheDocument();
    expect(within(dialog).getByText("Now").parentElement).toHaveTextContent(/^NowRevision 1/);
  });

  it("names the next revision even when the latest cannot be shown beside it", async () => {
    renderInEditor(ratesBasis, undefined, {
      preview: async () => ({ ok: true, next: 4, latest: null, same: false }),
    });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    const dialog = await screen.findByRole("dialog", { name: "Guardar la revisión 4" });
    expect(within(dialog).queryByText("Última")).not.toBeInTheDocument();
  });

  it.each([
    ["es", "Guardar revisión", "Sin cambios desde la revisión 2"],
    ["en", "Save revision", "No changes since revision 2"],
  ] as const)(
    "in %s, says nothing changed since the latest and asks nothing",
    async (locale, name, said) => {
      const { send } = renderInEditor(ratesBasis, undefined, {
        locale,
        preview: async () => ({ ok: true, next: 3, latest: latestOf(), same: true }),
      });
      await userEvent.setup().click(screen.getByRole("button", { name }));
      await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(said));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(send).not.toHaveBeenCalled();
    },
  );

  it("asks all the same when edits wait to be saved, and saves them first", async () => {
    const save = vi.fn(async () => ({ ok: true as const, version: 4, scenarioId: seatId(99) }));
    const send = vi.fn(async () => ({ ...revision(3), version: 4 }));
    const { store } = renderInEditor(ratesBasis, send, {
      save,
      preview: async () => ({ ok: true, next: 3, latest: latestOf(), same: true }),
    });
    const [first] = team;
    if (!first) throw new Error("expected a team");
    act(() => {
      store.getState().dispatch({ type: "remove", id: first.id });
    });
    await saveConfirmed();
    expect(save).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 4 });
  });

  it("says which revision was used again when nothing differed after all", async () => {
    renderInEditor(ratesBasis, async () => revision(2, true), { locale: "en" });
    await saveConfirmed(userEvent.setup(), "Save revision 3");
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("No changes since revision 2"),
    );
  });

  it.each([
    ["no-rate-access", "Guardar una revisión copia costes, y necesita acceso a tarifas."],
    ["not-found", "Este escenario ya no existe. Recarga la página."],
    ["failed", "No se ha podido comprobar si hay cambios. Vuelve a intentarlo."],
  ])("says why it could not tell what changed, and asks nothing: %s", async (reason, message) => {
    renderInEditor(ratesBasis, undefined, { preview: async () => ({ ok: false, reason }) });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says it could not tell when the preview throws", async () => {
    renderInEditor(ratesBasis, undefined, {
      preview: async () => {
        throw new Error("offline");
      },
    });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido comprobar si hay cambios. Vuelve a intentarlo.",
    );
  });

  it("is busy while it reads the latest revision, and reads it once", async () => {
    let answer: (outcome: RevisionPreviewAnswer) => void = () => {};
    const preview = vi.fn(
      () =>
        new Promise<RevisionPreviewAnswer>((resolve) => {
          answer = resolve;
        }),
    );
    renderInEditor(ratesBasis, undefined, { preview });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Guardar revisión" }));
    const button = screen.getByRole("button", { name: "Comprobando cambios…" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    // Seen too where the bar shows only its icon.
    expect(button).toHaveAttribute("title", "Comprobando cambios…");
    await user.click(button);
    expect(preview).toHaveBeenCalledTimes(1);
    await act(async () => answer({ ok: true, next: 3, latest: latestOf(), same: false }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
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
    const dialog = await saveConfirmed(user);
    const confirm = within(dialog).getByRole("button", { name: "Guardando revisión…" });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.click(confirm);
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => answer(revision(3)));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 3 guardada"),
    );
  });

  it.each([
    ["no-rate-access", "Guardar una revisión copia costes, y necesita acceso a tarifas."],
    ["limit", "Hoy no se pueden crear más copias de la demo. Vuelve a intentarlo mañana."],
    ["invalid", "No se ha podido guardar la revisión. Vuelve a intentarlo."],
  ])("says in the dialog, which stays open, why it was refused: %s", async (reason, message) => {
    renderInEditor(ratesBasis, async () => ({ ok: false, reason }));
    const dialog = await saveConfirmed();
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("No se ha guardado la revisión");
    expect(alert).toHaveTextContent(message);
    // Said once: not again under the button.
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it.each([
    ["conflict", "conflict"],
    ["not-found", "gone"],
  ])(
    "closes when a refusal (%s) stops saving, leaving the page's window to say it",
    async (reason, status) => {
      const { store } = renderInEditor(ratesBasis, async () => ({ ok: false, reason }));
      await saveConfirmed();
      expect(store.getState().saveStatus).toBe(status);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    },
  );

  it("says in the dialog that the revision waits when the changes could not be saved", async () => {
    const send = vi.fn();
    const { store } = renderInEditor(ratesBasis, send, {
      save: async () => ({ ok: false, reason: "failed" }),
    });
    const [first] = team;
    if (!first) throw new Error("expected a team");
    act(() => {
      store.getState().dispatch({ type: "remove", id: first.id });
    });
    const dialog = await saveConfirmed();
    expect(send).not.toHaveBeenCalled();
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "No se han podido guardar los cambios, así que la revisión tampoco.",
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
    await saveConfirmed();
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 3 guardada"),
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

  it("has no axe violations, with the confirmation open", async () => {
    renderInEditor(ratesBasis);
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    await screen.findByRole("dialog");
    await expectNoAxeViolations();
  });

  it("is an icon in the bar from lg, still named, and its answer floats a moment, then goes", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderInEditor(ratesBasis);
    const button = screen.getByRole("button", { name: "Guardar revisión" });
    expect(button).toHaveAttribute("title", "Guardar revisión");
    expect(button.querySelector("span")).toHaveClass("lg:sr-only");

    await saveConfirmed(userEvent.setup({ advanceTimers: vi.advanceTimersByTime }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 3 guardada"),
    );
    expect(screen.getByRole("status")).toHaveClass("absolute", "top-full");
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    vi.useRealTimers();
  });

  it("in a box, where the history starts, it is a named outline button that asks the same", async () => {
    const { send } = renderInEditor(ratesBasis, undefined, {
      variant: "box",
      preview: async () => ({ ok: true, next: 1, latest: null, same: false }),
    });
    const button = screen.getByRole("button", { name: "Guardar revisión" });
    expect(button).toHaveAttribute("data-variant", "outline");
    expect(button).not.toHaveAttribute("title");
    expect(button.querySelector("span")).not.toHaveClass("lg:sr-only");

    await saveConfirmed(userEvent.setup(), "Guardar la revisión 1");
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3 });
  });

  it("in a box, leaves the answer to the bar's button and moves the focus to the history", async () => {
    const { send } = renderInEditor(ratesBasis, undefined, {
      variant: "box",
      preview: async () => ({ ok: true, next: 1, latest: null, same: false }),
      // The history the page shows once the revision is saved.
      after: <ol id={HISTORY_ID} tabIndex={-1} aria-label="Historial" />,
    });

    await saveConfirmed(userEvent.setup(), "Guardar la revisión 1");

    expect(send).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("list", { name: "Historial" })).toHaveFocus());
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps a refusal under the button until it is dismissed, and gives the focus back", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderInEditor(ratesBasis, undefined, {
      preview: async () => ({ ok: false, reason: "not-found" }),
    });
    const button = screen.getByRole("button", { name: "Guardar revisión" });

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(button);
    expect((await screen.findByRole("alert")).parentElement).toHaveClass("absolute", "top-full");
    // A refusal is read at one's own pace (WCAG 2.2.1): it stays until it is dismissed.
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar el aviso" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    vi.useRealTimers();
  });
});
