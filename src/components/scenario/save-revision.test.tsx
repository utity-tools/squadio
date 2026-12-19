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
// next to the latest. It saves the scenario as the page shows it, with rate access only. Here, as the
// box that starts an empty history; the bar's ⋯ shares it and says the answer, which is the store's
// (scenario-actions.test.tsx).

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
    after,
  }: {
    locale?: "es" | "en";
    save?: (request: SaveRequest) => Promise<SaveOutcome>;
    preview?: Preview;
    after?: React.ReactNode;
  } = {},
) {
  const stores: ScenarioStore[] = [];
  renderWithIntl(
    <ScenarioStoreProvider>
      <ScenarioEditor scenarioId={seatId(99)} editing={{ basis, team, version: 3 }} save={save}>
        <ScenarioRevision send={send} preview={preview} />
        {after}
        <StoreSpy onStore={(store) => void stores.push(store)} />
      </ScenarioEditor>
    </ScenarioStoreProvider>,
    { locale },
  );
  const store = stores[0];
  if (!store) throw new Error("expected a store");
  /** What it answered, which the bar's ⋯ says. */
  const answer = () => store.getState().revisionNote?.answer;
  return { store, answer, send, preview };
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

  it("saves the revision once confirmed, closes, and answers with its number", async () => {
    const { send, answer } = renderInEditor(ratesBasis);
    await saveConfirmed();
    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3 });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(answer()).toMatchObject({ ok: true, number: 3 });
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

  it("answers that nothing changed since the latest and asks nothing", async () => {
    const { send, answer } = renderInEditor(ratesBasis, undefined, {
      preview: async () => ({ ok: true, next: 3, latest: latestOf(), same: true }),
    });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    await waitFor(() => expect(answer()).toEqual({ ok: true, number: 2, reused: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
  });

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

  it("answers which revision was used again when nothing differed after all", async () => {
    const { answer } = renderInEditor(ratesBasis, async () => revision(2, true), { locale: "en" });
    await saveConfirmed(userEvent.setup(), "Save revision 3");
    await waitFor(() => expect(answer()).toMatchObject({ ok: true, number: 2, reused: true }));
  });

  it.each([
    ["no-rate-access", "no-rate-access"],
    ["not-found", "not-found"],
    ["failed", "check-failed"],
  ])("answers why it could not tell what changed, and asks nothing: %s", async (reason, told) => {
    const { answer } = renderInEditor(ratesBasis, undefined, {
      preview: async () => ({ ok: false, reason }),
    });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    await waitFor(() => expect(answer()).toEqual({ ok: false, reason: told }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("answers that it could not tell when the preview throws", async () => {
    const { answer } = renderInEditor(ratesBasis, undefined, {
      preview: async () => {
        throw new Error("offline");
      },
    });
    await userEvent.setup().click(screen.getByRole("button", { name: "Guardar revisión" }));
    await waitFor(() => expect(answer()).toEqual({ ok: false, reason: "check-failed" }));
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
    const { answer: told } = renderInEditor(ratesBasis, send);
    const user = userEvent.setup();
    const dialog = await saveConfirmed(user);
    const confirm = within(dialog).getByRole("button", { name: "Guardando revisión…" });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    await user.click(confirm);
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => answer(revision(3)));
    await waitFor(() => expect(told()).toMatchObject({ ok: true, number: 3 }));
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

  it("leaves the answer to the bar's ⋯ and moves the focus to the history", async () => {
    const { send } = renderInEditor(ratesBasis, undefined, {
      preview: async () => ({ ok: true, next: 1, latest: null, same: false }),
      // The history the page shows once the revision is saved.
      after: <ol id={HISTORY_ID} tabIndex={-1} aria-label="Historial" />,
    });

    await saveConfirmed(userEvent.setup(), "Guardar la revisión 1");

    expect(send).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("list", { name: "Historial" })).toHaveFocus());
    expect(screen.queryByRole("status")).toBeNull();
  });
});
