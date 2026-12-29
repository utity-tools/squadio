import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import { HistoryControls } from "@/components/scenario/history-controls";
import { ScenarioEditor, ScenarioStoreProvider } from "@/components/scenario/scenario-editor";
import { LiveScenarioTeam } from "@/components/scenario/scenario-live";
import type { Commitment } from "@/lib/load/weekly-load";
import { hoursBasis } from "@/lib/scenarios/basis.fixtures";
import type { Member } from "@/lib/scenarios/change";
import { PM, personId, seatId, team } from "@/lib/scenarios/change.fixtures";
import type { RosterPerson } from "@/lib/scenarios/scenario-view";
import type { SaveOutcome, ScenarioStore } from "@/lib/scenarios/store";
import { stubHistory, stubScreen } from "@/test/navigation";
import { stubReactFlowLayout } from "@/test/react-flow";
import { renderWithIntl } from "@/test/render";
import { StoreSpy } from "@/test/store-spy";

import es from "../../../messages/es.json";

// The tree at once, not downloaded on demand (lazy-tree.test.tsx covers that).
vi.mock(
  "@/components/team-tree/lazy-team-canvas",
  () => import("@/components/team-tree/team-canvas"),
);
vi.mock("@/components/team-views/editor-width", () => import("@/test/editor-width"));
vi.mock("next/navigation", () => import("@/test/navigation"));

stubReactFlowLayout();

const never = () => new Promise<SaveOutcome>(() => {});

// The team of change.fixtures.ts: the manager (Role 1, Person 3) has the lead (Role 2, Person 1)
// and the designer (Role 4, an open role) under them; the developer (Role 3) reports to the lead
// and the tester (Role 5) to the designer.

/** The team as the page draws it; `drawing` changes its key, so it is drawn anew. */
function Team({ drawing }: { drawing: number }) {
  return <LiveScenarioTeam key={drawing} />;
}

function renderTeam({
  query = "?view=tree",
  wide = true,
  chosen = false,
  members = team,
  save = never,
  people = (all: RosterPerson[]) => all,
  commitments = [],
}: {
  query?: string;
  wide?: boolean;
  chosen?: boolean;
  members?: Member[];
  save?: () => Promise<SaveOutcome>;
  /** Changes the organization's people, as they are now. */
  people?: (all: RosterPerson[]) => RosterPerson[];
  /** What the other projects' chosen scenarios take of them. */
  commitments?: Commitment[];
} = {}) {
  stubScreen({ wide });
  stubHistory(`/scenarios/plan${query}`);
  const stores: ScenarioStore[] = [];
  const basis = {
    ...hoursBasis,
    scenario: { ...hoursBasis.scenario, chosen },
    people: people(hoursBasis.people),
    commitments,
  };
  const page = (drawing: number) => (
    <ScenarioStoreProvider>
      <ScenarioEditor
        scenarioId={seatId(99)}
        editing={{ basis, team: members, version: 1 }}
        save={save}
      >
        <HistoryControls />
        <Team drawing={drawing} />
        <StoreSpy onStore={(store) => void stores.push(store)} />
      </ScenarioEditor>
    </ScenarioStoreProvider>
  );
  const view = renderWithIntl(page(0));
  /** Draws the team anew, as the page does when it moves to the copy after the first save. */
  const redraw = () =>
    view.rerender(
      <NextIntlClientProvider locale="es" messages={es} timeZone="Europe/Madrid">
        {page(1)}
      </NextIntlClientProvider>,
    );
  const store = stores[0];
  if (!store) throw new Error("expected a store");
  return { ...view, store, redraw, user: userEvent.setup() };
}

const node = (role: string) => screen.getByRole("button", { name: new RegExp(`^${role},`) });
const nodeIds = (store: ScenarioStore) => store.getState().history.team.map((member) => member.id);
/** A person's week on another project: 60% from 7 to 11 June 2027. */
const busyIn = (person: number): Commitment => ({
  id: seatId(90),
  projectId: "other",
  projectName: "Other project",
  personId: personId(person),
  allocation: 60,
  startDate: "2027-06-07",
  endDate: "2027-06-11",
});
const OVER = /Por encima del 100\s% en 1 semana: 7 jun 2027: 160\s% con Other project/;

/** The form pattern (P-04): the fields scroll on their own, and the buttons come after them. */
function expectFormAnatomy(dialog: HTMLElement, submit: string) {
  const form = dialog.querySelector("form");
  const [header, body, footer] = [...form!.children];
  expect(header?.tagName).toBe("HEADER");
  expect(body).toHaveClass("overflow-y-auto");
  expect(
    within(footer as HTMLElement)
      .getAllByRole("button")
      .map((button) => button.textContent),
  ).toEqual(["Cancelar", submit]);
}

const menu = () => screen.getByRole("menu");

describe("the team's menus", () => {
  it("opens a node's actions with Enter, and gives focus back to it on Escape", async () => {
    const { user } = renderTeam();
    node("Role 2").focus();

    await user.keyboard("{Enter}");
    expect(menu()).toHaveAccessibleName("Acciones de Role 2 (Person 1)");
    expect(
      within(menu())
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Editar…", "Añadir a su cargo…", "Mover a…", "Quitar del equipo"]);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(node("Role 2")).toHaveFocus();
  });

  it("removes an assignment and moves focus to its manager", async () => {
    const { user, store } = renderTeam();
    node("Role 2").focus();

    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Quitar del equipo" }));

    expect(nodeIds(store)).not.toContain(seatId(2));
    await waitFor(() => expect(node("Role 1")).toHaveFocus());
    // Its report moved up to the manager.
    expect(store.getState().history.team.find((member) => member.id === seatId(3))?.reportsTo).toBe(
      seatId(1),
    );
  });

  it("adds a person below a node, named after their category, and focuses the new node", async () => {
    const { user, store } = renderTeam();
    node("Role 4").focus();

    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Añadir a su cargo…" }));
    const dialog = screen.getByRole("dialog", { name: "Añadir al equipo" });
    expect(dialog).toHaveAccessibleDescription(/Dependerá de Role 4 \(vacante\)/);
    expectFormAnatomy(dialog, "Añadir");
    const who = within(dialog).getByRole("radiogroup", { name: "Persona o vacante" });
    const options = within(who).getAllByRole("radio");
    expect(options[0]).toHaveFocus();
    expect(within(who).queryByRole("radio", { checked: true })).toBeNull();
    // People already on the team, and inactive ones, are not offered; nor is a category without
    // anyone to offer.
    const named = (name: string | RegExp) => within(who).getByRole("radio", { name });
    expect(options).toEqual([
      named("Vacante de Senior Developer"),
      named("Vacante de Project Manager"),
      named(/^Person 2, Senior Developer, ocupación hoy: 0\s%$/),
    ]);
    expect(
      within(who)
        .getAllByRole("group")
        .map((group) => group.getAttribute("aria-labelledby"))
        .map((id) => document.getElementById(id!)?.textContent),
    ).toEqual(["Vacantes", "Senior Developer"]);
    expect(within(who).getByText(/^ocupación hoy: 0\s%$/)).toBeVisible();

    // The whole row picks it.
    await user.click(within(who).getByText("Person 2"));
    expect(named(/^Person 2/)).toBeChecked();
    expect(within(dialog).getByRole("textbox", { name: "Rol en el proyecto" })).toHaveValue(
      "Senior Developer",
    );
    await user.click(within(dialog).getByRole("button", { name: "Añadir" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const added = store.getState().history.team.find((member) => member.personId === personId(2));
    expect(added).toMatchObject({
      projectRole: "Senior Developer",
      reportsTo: seatId(4),
      allocation: 100,
      weeklyHours: 37.5,
    });
    await waitFor(() => expect(node("Senior Developer")).toHaveFocus());
  });

  it("edits an assignment's fields in one change, and focuses it again", async () => {
    const { user, store } = renderTeam();
    node("Role 2").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Editar…" }));
    const dialog = screen.getByRole("dialog", { name: "Editar Role 2 (Person 1)" });
    const field = (name: string) => within(dialog).getByRole("textbox", { name });

    expectFormAnatomy(dialog, "Guardar");
    expect(field("Rol en el proyecto")).toHaveFocus();
    expect(field("Horas semanales")).toHaveValue("30");
    await user.clear(field("Rol en el proyecto"));
    await user.type(field("Rol en el proyecto"), "Architect");
    await user.clear(field("Dedicación (%)"));
    await user.type(field("Dedicación (%)"), "50");
    await user.clear(field("Horas semanales"));
    await user.type(field("Horas semanales"), "32,5");
    const entries = store.getState().history.entries.length;
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(store.getState().history.entries).toHaveLength(entries + 1);
    expect(store.getState().history.entries.at(-1)?.changes[0]).toEqual({
      type: "edit",
      id: seatId(2),
      set: { projectRole: "Architect", allocation: 50, weeklyHours: 32.5 },
    });
    await waitFor(() => expect(node("Architect")).toHaveFocus());
  });

  it("offers the people of the role's category, and a person brings their hours", async () => {
    const { user, store } = renderTeam();
    node("Role 2").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Editar…" }));
    const dialog = screen.getByRole("dialog");
    const who = within(dialog).getByRole("combobox", { name: "Persona o vacante" });

    // Its own person, the other active Senior Developer; not the inactive one, nor the PM.
    expect(
      within(who)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "Vacante (sin persona)",
      expect.stringMatching(/^Person 1, ocupación hoy: 0\s%$/),
      expect.stringMatching(/^Person 2, ocupación hoy: 0\s%$/),
    ]);
    const hours = within(dialog).getByRole("textbox", { name: "Horas semanales" });
    // Nobody, or the person it had, brings back the seat's 30 h; a new person, theirs.
    await user.selectOptions(who, personId(2));
    expect(hours).toHaveValue("37,5");
    await user.selectOptions(who, "");
    expect(hours).toHaveValue("30");
    await user.selectOptions(who, personId(2));
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

    expect(store.getState().history.team.find((member) => member.id === seatId(2))).toMatchObject({
      personId: personId(2),
      weeklyHours: 37.5,
    });
  });

  it("keeps offering the role's own person after they moved to another category", async () => {
    // Person 1, the lead's, is now a Project Manager.
    const { user } = renderTeam({
      people: (people) =>
        people.map((person) =>
          person.id === personId(1) ? { ...person, categoryId: PM } : person,
        ),
    });
    node("Role 2").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Editar…" }));
    const who = within(screen.getByRole("dialog")).getByRole("combobox", {
      name: "Persona o vacante",
    });

    expect(who).toHaveValue(personId(1));
    expect(within(who).getByRole("option", { selected: true })).toHaveTextContent(/^Person 1/);
  });

  it("names the date a problem is about, and takes the keyboard there", async () => {
    const { user } = renderTeam();
    node("Role 2").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Editar…" }));
    const dialog = screen.getByRole("dialog");
    const start = within(dialog).getByLabelText("Inicio");

    await user.clear(start);
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Escribe la fecha de inicio completa.",
    );
    expect(start).toHaveFocus();
    expect(start).toHaveAccessibleDescription("Escribe la fecha de inicio completa.");
  });

  it("ties each problem to its field, and saves nothing when nothing changed", async () => {
    const { user, store } = renderTeam();
    node("Role 2").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Editar…" }));
    const dialog = screen.getByRole("dialog");
    const allocation = within(dialog).getByRole("textbox", { name: "Dedicación (%)" });

    await user.clear(allocation);
    await user.type(allocation, "150");
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "La dedicación es un número entero del 0 al 100.",
    );
    expect(allocation).toHaveAttribute("aria-invalid", "true");

    await user.clear(allocation);
    await user.type(allocation, "100");
    const entries = store.getState().history.entries.length;
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(store.getState().history.entries).toHaveLength(entries);
    await waitFor(() => expect(node("Role 2")).toHaveFocus());
  });

  it("says a problem below its field", async () => {
    const { user } = renderTeam();
    node("Role 2").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Editar…" }));
    const dialog = screen.getByRole("dialog");
    const hours = within(dialog).getByRole("textbox", { name: "Horas semanales" });

    await user.clear(hours);
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    const alert = within(dialog).getByRole("alert");
    expect(hours.closest("[data-slot=field]")).toContainElement(alert);
  });

  it("warns of the over-allocation an edit would leave, and still saves it", async () => {
    const { user, store } = renderTeam({ commitments: [busyIn(1)] });
    node("Role 2").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Editar…" }));
    const dialog = screen.getByRole("dialog");
    const warning = within(dialog).getByRole("status");
    expect(warning).toHaveTextContent(OVER);
    expect(warning).toHaveTextContent("Es un aviso: puedes seguir adelante.");

    // Nobody, or no more than the rest of the week, and there is nothing to warn about.
    const who = within(dialog).getByRole("combobox", { name: "Persona o vacante" });
    await user.selectOptions(who, "");
    expect(warning).toBeEmptyDOMElement();
    await user.selectOptions(who, personId(1));
    const allocation = within(dialog).getByRole("textbox", { name: "Dedicación (%)" });
    await user.clear(allocation);
    // A form that cannot be saved yet has no load to tell.
    expect(warning).toBeEmptyDOMElement();
    await user.type(allocation, "41");
    expect(warning).toHaveTextContent(/101\s% con Other project/);
    await user.clear(allocation);
    await user.type(allocation, "40");
    expect(warning).toBeEmptyDOMElement();

    await user.clear(allocation);
    await user.type(allocation, "90");
    expect(warning).toHaveTextContent(/150\s% con Other project/);
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      store.getState().history.team.find((member) => member.id === seatId(2))?.allocation,
    ).toBe(90);
  });

  it("warns of the over-allocation an add would leave, and still adds", async () => {
    const { user, store } = renderTeam({ commitments: [busyIn(2)] });
    await user.click(screen.getByRole("button", { name: "Añadir al equipo…" }));
    const dialog = screen.getByRole("dialog");
    const warning = within(dialog).getByRole("status");
    expect(warning).toBeEmptyDOMElement();

    await user.click(within(dialog).getByRole("radio", { name: /^Person 2/ }));
    expect(warning).toHaveTextContent(OVER);
    await user.click(within(dialog).getByRole("radio", { name: "Vacante de Senior Developer" }));
    expect(warning).toBeEmptyDOMElement();

    await user.click(within(dialog).getByRole("radio", { name: /^Person 2/ }));
    await user.clear(within(dialog).getByRole("textbox", { name: "Rol en el proyecto" }));
    expect(warning).toHaveTextContent(OVER);
    await user.type(within(dialog).getByRole("textbox", { name: "Rol en el proyecto" }), "QA");
    await user.click(within(dialog).getByRole("button", { name: "Añadir" }));
    expect(store.getState().history.team.some((member) => member.personId === personId(2))).toBe(
      true,
    );
  });

  it("says on the list that nobody was chosen, and takes the keyboard there", async () => {
    const { user } = renderTeam();
    await user.click(screen.getByRole("button", { name: "Añadir al equipo…" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Añadir" }));

    const who = within(dialog).getByRole("radiogroup");
    expect(who).toBeInvalid();
    expect(who).toHaveAccessibleDescription("Elige una persona o una vacante.");
    expect(within(who).getAllByRole("radio")[0]).toHaveFocus();
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Elige una persona o una vacante.");
  });

  it("keeps a typed project role when the choice changes", async () => {
    const { user } = renderTeam();
    await user.click(screen.getByRole("button", { name: "Añadir al equipo…" }));
    const dialog = screen.getByRole("dialog", { name: "Añadir al equipo" });
    expect(dialog).toHaveAccessibleDescription(/No dependerá de nadie/);
    const role = within(dialog).getByRole("textbox", { name: "Rol en el proyecto" });

    await user.type(role, "QA");
    await user.click(within(dialog).getByRole("radio", { name: "Vacante de Project Manager" }));
    expect(role).toHaveValue("QA");

    // The form checks itself, in the page's language, and ties the problem to its field.
    await user.clear(role);
    await user.click(within(dialog).getByRole("button", { name: "Añadir" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Escribe el rol en el proyecto.");
    expect(role).toHaveAttribute("aria-invalid", "true");
    expect(role).toHaveAccessibleDescription("Escribe el rol en el proyecto.");
  });

  it("gives focus back to the node when a dialog is cancelled", async () => {
    const { user } = renderTeam();
    node("Role 3").focus();

    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Mover a…" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(node("Role 3")).toHaveFocus());
  });

  it("moves an assignment only where the change model accepts it, and focuses it", async () => {
    const { user, store } = renderTeam();
    node("Role 4").focus();

    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Mover a…" }));
    const dialog = screen.getByRole("dialog", { name: "Mover Role 4 (vacante)" });
    const reportsTo = within(dialog).getByRole("combobox", { name: "Depende de" });
    // Not itself, not the tester below it, not the manager it reports to already.
    expect(
      within(reportsTo)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Nadie (encabeza el equipo)", "Role 2 (Person 1)", "Role 3 (vacante)"]);
    expect(reportsTo).toHaveFocus();
    expectFormAnatomy(dialog, "Mover");

    await user.selectOptions(reportsTo, "Role 2 (Person 1)");
    await user.click(within(dialog).getByRole("button", { name: "Mover" }));

    expect(store.getState().history.team.find((member) => member.id === seatId(4))?.reportsTo).toBe(
      seatId(2),
    );
    await waitFor(() => expect(node("Role 4")).toHaveFocus());
  });

  it("selects what an undo from the header touched, leaving focus on the button", async () => {
    const { user, store } = renderTeam();
    act(() => void store.getState().dispatch({ type: "remove", id: seatId(5) }));
    const undo = screen.getByRole("button", { name: /Deshacer/ });

    await user.click(undo);

    expect(nodeIds(store)).toContain(seatId(5));
    expect(undo).toHaveFocus();
    expect(node("Role 5")).toHaveAttribute("aria-current", "true");
  });

  it("keeps the selection and the focus when the page draws the team anew", async () => {
    const { user, redraw, store } = renderTeam();
    node("Role 4").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Quitar del equipo" }));
    await waitFor(() => expect(node("Role 1")).toHaveFocus());

    redraw();

    expect(nodeIds(store)).not.toContain(seatId(4));
    await waitFor(() => expect(node("Role 1")).toHaveFocus());
    expect(node("Role 1")).toHaveAttribute("aria-current", "true");
  });

  it("follows the selection and the focus to the copy's ids after the first save", async () => {
    const copyOf = (id: string) => id.replace("-8000-", "-9000-");
    const ids = [...team.map((member) => member.id), seatId(99)];
    const save = () =>
      Promise.resolve<SaveOutcome>({
        ok: true,
        version: 2,
        scenarioId: copyOf(seatId(99)),
        renamed: Object.fromEntries(ids.map((id) => [id, copyOf(id)])),
      });
    const { user, redraw, store } = renderTeam({ save });
    node("Role 4").focus();
    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Quitar del equipo" }));

    await waitFor(() => expect(store.getState().scenarioId).toBe(copyOf(seatId(99))), {
      timeout: 2_000,
    });
    redraw();

    await waitFor(() => expect(node("Role 1")).toHaveFocus());
    expect(node("Role 1")).toHaveAttribute("data-assignment", copyOf(seatId(1)));
    expect(node("Role 1")).toHaveAttribute("aria-current", "true");
  });

  it("leaves focus where a click outside an open menu puts it", async () => {
    const { user } = renderTeam();
    node("Role 2").focus();
    await user.keyboard("{Enter}");

    // What a click does, short of the mouse events d3's zoom cannot take in jsdom.
    const other = node("Role 3");
    fireEvent.pointerDown(other);
    other.focus();
    fireEvent.click(other);
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

    expect(node("Role 3")).toHaveFocus();
  });

  it("gives focus back to the cell a row's menu was opened from", async () => {
    const { user } = renderTeam({ query: "?view=table" });
    const row = screen
      .getAllByRole("row")
      .find((candidate) => candidate.dataset.row === seatId(2))!;
    const cell = within(row).getAllByRole("gridcell")[2]!;
    cell.focus();

    await user.keyboard("{Enter}");
    expect(menu()).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(cell).toHaveFocus();
  });

  it("opens a row's actions with Enter in the table", async () => {
    const { user } = renderTeam({ query: "?view=table" });
    const row = screen
      .getAllByRole("row")
      .find((candidate) => candidate.dataset.row === seatId(2))!;
    row.focus();

    await user.keyboard("{Enter}");
    expect(menu()).toHaveAccessibleName("Acciones de Role 2 (Person 1)");
    await user.keyboard("{Escape}");
    expect(row).toHaveFocus();
  });

  it("starts an empty team, and goes back to its button when the last assignment leaves", async () => {
    const { user, store } = renderTeam({ members: [] });
    await user.click(screen.getByRole("button", { name: "Añadir al equipo…" }));
    const dialog = screen.getByRole("dialog", { name: "Añadir al equipo" });
    // A team without assignments starts with the next full month (docs/domain.md, "Changes").
    expect(dialog).toHaveAccessibleDescription(/durante el mes que viene/);
    await user.click(within(dialog).getByRole("radio", { name: "Vacante de Project Manager" }));
    await user.click(within(dialog).getByRole("button", { name: "Añadir" }));
    await waitFor(() => expect(node("Project Manager")).toHaveFocus());

    await user.keyboard("{Enter}");
    await user.click(within(menu()).getByRole("menuitem", { name: "Quitar del equipo" }));

    expect(store.getState().history.team).toEqual([]);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Añadir al equipo…" })).toHaveFocus(),
    );
  });

  it("offers nothing on a chosen scenario's team or on a narrow screen", async () => {
    const chosen = renderTeam({ chosen: true });
    node("Role 2").focus();
    await chosen.user.keyboard("{Enter}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Añadir al equipo…" })).not.toBeInTheDocument();
    chosen.unmount();

    const narrow = renderTeam({ query: "?view=table", wide: false });
    expect(screen.queryByRole("button", { name: "Añadir al equipo…" })).not.toBeInTheDocument();
    narrow.unmount();

    renderTeam({ members: [], wide: false });
    expect(screen.getByText("Sus asignaciones aparecerán aquí.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Añadir al equipo…" })).not.toBeInTheDocument();
  });
});

describe("starting from an example team", () => {
  /** A role's select is named by the role and its allocation, which never wrap apart. */
  const role = (name: string, allocation: number) => `${name} · ${allocation}\u00a0%`;

  it("adds the example's open roles in one step, which one undo takes back", async () => {
    const { user, store } = renderTeam({ members: [] });
    await user.click(screen.getByRole("button", { name: "Empezar desde un ejemplo" }));
    const dialog = screen.getByRole("dialog", { name: "Empezar desde un equipo de ejemplo" });
    // Each example names its size in open roles; what it creates is on the right, by role.
    expect(within(dialog).getByRole("radio", { name: "Aplicación web 5 vacantes" })).toBeChecked();
    expect(within(dialog).queryByText("Estructura")).not.toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription(
      "Solo vacantes: después pones a las personas. Se deshace de una vez.",
    );
    // The organization has a Project Manager and a Senior Developer, chosen by name.
    expect(
      within(dialog).getByRole("combobox", { name: role("Senior Developer", 100) }),
    ).toHaveDisplayValue("Senior Developer");
    expect(within(dialog).getByText("Tu organización no tiene «DevOps Engineer».")).toBeVisible();

    await user.click(within(dialog).getByRole("button", { name: "Crear 5 vacantes" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Elige una categoría para este rol, o «Dejar fuera».",
    );
    const frontend = within(dialog).getByRole("combobox", {
      name: role("Frontend Developer", 100),
    });
    expect(frontend).toHaveFocus();
    expect(frontend).toHaveAttribute("aria-invalid", "true");
    // The problem is read with the hint, not instead of it.
    expect(frontend).toHaveAccessibleDescription(
      "Tu organización no tiene «Frontend Developer». Elige una categoría para este rol, o «Dejar fuera».",
    );

    await user.selectOptions(frontend, "Senior Developer");
    await user.selectOptions(
      within(dialog).getByRole("combobox", { name: role("DevOps Engineer", 50) }),
      "Dejar fuera",
    );
    await user.selectOptions(
      within(dialog).getByRole("combobox", { name: role("Junior Developer", 100) }),
      "Senior Developer",
    );
    await user.click(within(dialog).getByRole("button", { name: "Crear 4 vacantes" }));

    const { history } = store.getState();
    expect(history.entries).toHaveLength(1);
    expect(history.team.map((member) => [member.projectRole, member.allocation])).toEqual(
      expect.arrayContaining([
        ["Project Manager", 50],
        ["Senior Developer", 100],
        ["Frontend Developer", 100],
        ["Junior Developer", 100],
      ]),
    );
    expect(history.team.every((member) => member.personId === null)).toBe(true);
    await waitFor(() => expect(node("Project Manager")).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Deshacer" }));
    expect(store.getState().history.team).toEqual([]);
  });

  it("keeps the team empty when the dialog is cancelled, and refuses leaving every role out", async () => {
    const { user, store } = renderTeam({ members: [] });
    await user.click(screen.getByRole("button", { name: "Empezar desde un ejemplo" }));
    let dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: /Mantenimiento/ }));
    for (const [name, allocation] of [
      ["Project Manager", 20],
      ["Senior Developer", 50],
      ["Junior Developer", 100],
    ] as const) {
      await user.selectOptions(
        within(dialog).getByRole("combobox", { name: role(name, allocation) }),
        "Dejar fuera",
      );
    }
    await user.click(within(dialog).getByRole("button", { name: "Crear vacantes" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Deja al menos un rol para añadir.",
    );

    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(store.getState().history.entries).toEqual([]);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Empezar desde un ejemplo" })).toHaveFocus(),
    );
    dialog = screen.queryByRole("dialog") as HTMLElement;
    expect(dialog).toBeNull();
  });

  it("numbers a role the example repeats, so each select has a name of its own", async () => {
    const { user } = renderTeam({ members: [] });
    await user.click(screen.getByRole("button", { name: "Empezar desde un ejemplo" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: /Producto con plataforma/ }));
    expect(
      within(dialog).getByRole("combobox", { name: role("Senior Developer (1)", 100) }),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("combobox", { name: role("Senior Developer (2)", 100) }),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("combobox", { name: role("Project Manager", 50) }),
    ).toBeVisible();
  });

  it("is offered on an empty team only, and never where the team cannot be edited", () => {
    const started = renderTeam();
    expect(
      screen.queryByRole("button", { name: "Empezar desde un ejemplo" }),
    ).not.toBeInTheDocument();
    started.unmount();

    const chosen = renderTeam({ members: [], chosen: true });
    expect(
      screen.queryByRole("button", { name: "Empezar desde un ejemplo" }),
    ).not.toBeInTheDocument();
    chosen.unmount();

    renderTeam({ members: [], wide: false });
    expect(
      screen.queryByRole("button", { name: "Empezar desde un ejemplo" }),
    ).not.toBeInTheDocument();
  });
});
