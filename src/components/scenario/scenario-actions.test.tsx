import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { hoursBasis, ratesBasis } from "@/lib/scenarios/basis.fixtures";
import { seatId, team } from "@/lib/scenarios/change.fixtures";
import type { ScenarioBasis } from "@/lib/scenarios/scenario-view";
import type { SaveOutcome, ScenarioStore } from "@/lib/scenarios/store";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";
import { StoreSpy } from "@/test/store-spy";

import type { SendDuplicate } from "./duplicate-scenario";
import type { RevisionPreviewAnswer, ScenarioRevisionProps } from "./save-revision";
import { ScenarioActions } from "./scenario-actions";
import { ScenarioEditor, ScenarioStoreProvider } from "./scenario-editor";

const push = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push }) }));

// ADR 0019, rule 4: the scenario's secondary actions, «Duplicar» and «Guardar revisión», in its ⋯
// menu at every width. The menu goes once an action is chosen, so what it answers shows under ⋯.

const COPY = "00000000-0000-4000-8000-0000000000c0";
const changed = async (): Promise<RevisionPreviewAnswer> => ({
  ok: true,
  next: 3,
  latest: null,
  same: false,
});

function renderActions({
  basis = ratesBasis,
  duplicate = vi.fn<SendDuplicate>(async () => ({ ok: true, scenarioId: COPY })),
  send = vi.fn(async () => ({
    ok: true,
    version: 3,
    scenarioId: seatId(99),
    revision: { id: seatId(903), number: 3 },
    reused: false,
  })),
  preview = vi.fn(changed),
}: {
  basis?: ScenarioBasis;
  duplicate?: SendDuplicate;
} & Partial<ScenarioRevisionProps> = {}) {
  const stores: ScenarioStore[] = [];
  const save = vi.fn(() => new Promise<SaveOutcome>(() => {}));
  renderWithIntl(
    <ScenarioStoreProvider>
      <ScenarioEditor scenarioId={seatId(99)} editing={{ basis, team, version: 3 }} save={save}>
        <ScenarioActions duplicate={duplicate} revision={{ send, preview }} />
        <StoreSpy onStore={(store) => void stores.push(store)} />
      </ScenarioEditor>
    </ScenarioStoreProvider>,
  );
  const store = stores[0];
  if (!store) throw new Error("expected a store");
  return { store, duplicate, send, preview };
}

const trigger = () => screen.getByRole("button", { name: "Acciones de Plan A" });
const item = (name: string) => screen.getByRole("menuitem", { name });

async function choose(name: string, user = userEvent.setup()) {
  await user.click(trigger());
  await user.click(item(name));
}

const removeSomeone = (store: ScenarioStore) =>
  act(() => {
    store.getState().dispatch({ type: "remove", id: team[0]!.id });
  });

afterEach(() => {
  vi.useRealTimers();
  push.mockReset();
});

describe("ScenarioActions", () => {
  it("offers both in one menu, named after the scenario", async () => {
    renderActions();
    await userEvent.setup().click(trigger());

    const menu = screen.getByRole("menu", { name: "Acciones de Plan A" });
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((each) => each.textContent),
    ).toEqual(["Duplicar", "Guardar revisión"]);
    await expectNoAxeViolations();
  });

  it("is not there without rate access: both copy restricted money", () => {
    renderActions({ basis: hoursBasis });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("duplicates the page's scenario and opens the copy", async () => {
    const { duplicate } = renderActions();
    await choose("Duplicar");

    expect(duplicate).toHaveBeenCalledWith({ scenarioId: seatId(99), locale: "es" });
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/scenarios/${COPY}`));
  });

  it("says it is duplicating once the menu is gone, and sends it once", async () => {
    const duplicate = vi.fn<SendDuplicate>(() => new Promise(() => {}));
    renderActions({ duplicate });
    const user = userEvent.setup();
    await choose("Duplicar", user);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByText("Duplicando…")).toHaveAttribute("role", "status");

    await user.click(trigger());
    expect(item("Duplicando…")).toHaveAttribute("aria-disabled", "true");
    await user.click(item("Duplicando…"));
    expect(duplicate).toHaveBeenCalledTimes(1);
  });

  it("saves no revision while it duplicates: the copy's page is about to open", async () => {
    renderActions({ duplicate: () => new Promise(() => {}) });
    const user = userEvent.setup();
    await choose("Duplicar", user);
    await user.click(trigger());

    expect(item("Guardar revisión")).toHaveAttribute("aria-disabled", "true");
    await user.click(item("Guardar revisión"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("waits for the page's changes to be saved to duplicate, and says so", async () => {
    const { store, duplicate } = renderActions();
    removeSomeone(store);
    const user = userEvent.setup();
    await user.click(trigger());

    expect(item("Duplicar")).toHaveAttribute("aria-disabled", "true");
    expect(item("Duplicar")).toHaveAccessibleDescription(
      "Se podrá duplicar cuando se guarden los cambios.",
    );
    // The reason is on screen too, and the menu stays to read it.
    await user.click(item("Duplicar"));
    expect(screen.getByText("Se podrá duplicar cuando se guarden los cambios.")).toBeVisible();
    expect(duplicate).not.toHaveBeenCalled();
  });

  it("keeps a refusal to duplicate under ⋯ until it is dismissed, and gives the focus back", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderActions({ duplicate: async () => ({ ok: false, reason: "too-many" }) });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await choose("Duplicar", user);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Este proyecto ya tiene 20 escenarios, el máximo.");
    // A refusal is read at one's own pace (WCAG 2.2.1).
    act(() => vi.advanceTimersByTime(60_000));
    expect(alert).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar el aviso" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it("saves a revision once confirmed, says its number a moment, and gives the focus back", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { send } = renderActions();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await choose("Guardar revisión", user);
    const dialog = await screen.findByRole("dialog", { name: "Guardar la revisión 3" });
    await user.click(within(dialog).getByRole("button", { name: "Guardar la revisión 3" }));

    expect(send).toHaveBeenCalledWith({ scenarioId: seatId(99), baseVersion: 3 });
    const note = await screen.findByText("Revisión 3 guardada");
    expect(note).toHaveAttribute("role", "status");
    await waitFor(() => expect(trigger()).toHaveFocus());
    act(() => vi.advanceTimersByTime(5000));
    expect(note).toBeEmptyDOMElement();
  });

  it("gives the focus back to ⋯ when the revision is cancelled", async () => {
    const { send } = renderActions();
    const user = userEvent.setup();
    await choose("Guardar revisión", user);
    await user.click(await screen.findByRole("button", { name: "Cancelar" }));

    expect(send).not.toHaveBeenCalled();
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it("says it is checking the latest revision, and reads it once", async () => {
    const preview = vi.fn(() => new Promise<RevisionPreviewAnswer>(() => {}));
    renderActions({ preview });
    const user = userEvent.setup();
    await choose("Guardar revisión", user);
    expect(screen.getByText("Comprobando cambios…")).toHaveAttribute("role", "status");

    await user.click(trigger());
    await user.click(item("Comprobando cambios…"));
    expect(preview).toHaveBeenCalledTimes(1);
  });

  it("says nothing changed since the latest revision, and asks nothing", async () => {
    renderActions({
      preview: async () => ({ ok: true, next: 3, latest: null, same: true }),
    });
    await choose("Guardar revisión");

    expect(await screen.findByText("Sin cambios desde la revisión 2")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says nothing more once the team changes", async () => {
    const { store } = renderActions({
      preview: async () => ({ ok: true, next: 3, latest: null, same: true }),
    });
    await choose("Guardar revisión");
    const note = await screen.findByText("Sin cambios desde la revisión 2");
    removeSomeone(store);
    expect(note).toBeEmptyDOMElement();
  });

  it.each([
    ["no-rate-access", "Guardar una revisión copia costes, y necesita acceso a tarifas."],
    ["not-found", "Este escenario ya no existe. Recarga la página."],
  ])("says under ⋯ why it was refused: %s", async (reason, message) => {
    renderActions({ preview: async () => ({ ok: false, reason }) });
    await choose("Guardar revisión");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("says under ⋯ why it could not tell what changed, until it is dismissed", async () => {
    renderActions({ preview: async () => ({ ok: false, reason: "failed" }) });
    const user = userEvent.setup();
    await choose("Guardar revisión", user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido comprobar si hay cambios. Vuelve a intentarlo.",
    );
    await user.click(screen.getByRole("button", { name: "Cerrar el aviso" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it("shows one refusal at a time: the last action's", async () => {
    renderActions({
      duplicate: async () => ({ ok: false, reason: "too-many" }),
      preview: async () => ({ ok: false, reason: "failed" }),
    });
    const user = userEvent.setup();
    await choose("Duplicar", user);
    await screen.findByRole("alert");
    await choose("Guardar revisión", user);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido comprobar"),
    );
    await choose("Duplicar", user);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("20 escenarios"));
  });

  it("says the store's last answer, as the copy's page does after a first revision moved there", async () => {
    const { store } = renderActions();
    act(() => {
      store.setState({ revisionNote: { answer: { ok: true, number: 1, reused: false }, seq: 1 } });
    });
    expect(await screen.findByText("Revisión 1 guardada")).toBeInTheDocument();
  });
});
