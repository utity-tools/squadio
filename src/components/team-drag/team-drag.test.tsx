import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Bench } from "@/components/bench/bench";
import { ScenarioEditor, ScenarioStoreProvider } from "@/components/scenario/scenario-editor";
import { LiveScenarioTeam } from "@/components/scenario/scenario-live";
import { hoursBasis } from "@/lib/scenarios/basis.fixtures";
import type { Member } from "@/lib/scenarios/change";
import { SENIOR, personId, seatId, team } from "@/lib/scenarios/change.fixtures";
import type { SaveOutcome, ScenarioStore } from "@/lib/scenarios/store";
import { stubHistory, stubScreen } from "@/test/navigation";
import { stubReactFlowLayout } from "@/test/react-flow";
import { renderWithIntl } from "@/test/render";
import { StoreSpy } from "@/test/store-spy";

// The tree at once, not downloaded on demand (lazy-tree.test.tsx covers that).
vi.mock(
  "@/components/team-tree/lazy-team-canvas",
  () => import("@/components/team-tree/team-canvas"),
);
vi.mock("@/components/team-views/editor-width", () => import("@/test/editor-width"));
vi.mock("next/navigation", () => import("@/test/navigation"));

stubReactFlowLayout();

// ADR 0008, point 1: one pointer-events layer drags people from the bench into the team, and
// assignments inside it. jsdom lays nothing out, so `elementFromPoint` returns what `pointAt` says.
// The team of change.fixtures.ts: the manager (Role 1) has the lead (Role 2) and the designer
// (Role 4) under them; the tester (Role 5) reports to the designer. Person 2 is on the bench only.

let under: Element | null = null;
const pointAt = (element: Element | null) => void (under = element);

afterEach(() => {
  under = null;
});

function renderPage({
  wide = true,
  chosen = false,
  members = team,
}: { wide?: boolean; chosen?: boolean; members?: Member[] } = {}) {
  stubScreen({ wide });
  stubHistory("/scenarios/plan?view=tree");
  document.elementFromPoint = () => under;
  const stores: ScenarioStore[] = [];
  const basis = { ...hoursBasis, scenario: { ...hoursBasis.scenario, chosen } };
  const view = renderWithIntl(
    <ScenarioStoreProvider>
      <ScenarioEditor
        scenarioId={seatId(99)}
        editing={{ basis, team: members, version: 1 }}
        save={() => new Promise<SaveOutcome>(() => {})}
      >
        <Bench day="2026-10-29" />
        <LiveScenarioTeam />
        <StoreSpy onStore={(store) => void stores.push(store)} />
      </ScenarioEditor>
    </ScenarioStoreProvider>,
  );
  const store = stores[0];
  if (!store) throw new Error("expected a store");
  return { ...view, store };
}

const node = (role: string) => screen.getByRole("button", { name: new RegExp(`^${role},`) });
const benchCard = (name: string) =>
  screen
    .getAllByText(name)
    .find((text) => text.closest("[data-bench-person]"))!
    .closest("li")!;
const gripOf = (element: HTMLElement) =>
  element.closest(".react-flow__node")?.querySelector<HTMLElement>("[data-drag-grip]") ?? null;
const canvas = () => document.querySelector<HTMLElement>("[data-drop-root]")!;

const pointer = { pointerId: 1, isPrimary: true, button: 0, pointerType: "mouse" };

/** Presses on `from`, moves past the threshold over `to`, and lets go there. */
function drag(from: HTMLElement, to: Element | null, { drop = true } = {}) {
  fireEvent.pointerDown(from, { ...pointer, clientX: 10, clientY: 10 });
  pointAt(to);
  fireEvent.pointerMove(window, { ...pointer, clientX: 40, clientY: 40 });
  if (drop) fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
}

const memberOf = (store: ScenarioStore, person: string) =>
  store.getState().history.team.find((member) => member.personId === person);

describe("dragging from the bench", () => {
  it("adds the person under the node they are dropped on, and focuses the new node", async () => {
    const { store } = renderPage();

    drag(benchCard("Person 2"), node("Role 4"));

    // The defaults of "Add to team…": the category's name and 100%.
    expect(memberOf(store, personId(2))).toMatchObject({
      reportsTo: seatId(4),
      categoryId: SENIOR,
      projectRole: "Senior Developer",
      allocation: 100,
    });
    await waitFor(() => expect(node("Senior Developer")).toHaveFocus());
  });

  it("adds the person at the top of the team when dropped on the canvas", () => {
    const { store } = renderPage();

    drag(benchCard("Person 2"), canvas());

    expect(memberOf(store, personId(2))?.reportsTo).toBeNull();
  });

  it("starts an empty team from its empty state", () => {
    const { store } = renderPage({ members: [] });

    drag(benchCard("Person 2"), screen.getByRole("heading", { name: /equipo/i }));

    expect(memberOf(store, personId(2))?.reportsTo).toBeNull();
  });

  it("does nothing when dropped outside the team", () => {
    const { store } = renderPage();

    drag(benchCard("Person 2"), document.body);

    expect(memberOf(store, personId(2))).toBeUndefined();
    expect(store.getState().history.cursor).toBe(0);
  });

  it("shows what is dragged under the pointer, and highlights only a zone that takes it", () => {
    renderPage();

    drag(benchCard("Person 2"), node("Role 4"), { drop: false });
    expect(document.querySelector("[data-drag-ghost]")).toHaveTextContent("Person 2");
    expect(node("Role 4")).toHaveAttribute("data-drop-target");

    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
    expect(document.querySelector("[data-drag-ghost]")).toBeNull();
    expect(node("Role 4")).not.toHaveAttribute("data-drop-target");
  });

  it("carries a copy of the card, and leaves its place an empty dashed gap (E-06)", () => {
    renderPage();

    drag(benchCard("Person 2"), node("Role 4"), { drop: false });
    const copy = document.querySelector("[data-drag-ghost] > *")!;
    // The card's own shape and rows, lifted.
    expect(copy).toHaveClass("w-60", "h-28", "shadow-lg");
    expect(copy).toHaveTextContent("Person 2");
    expect(copy).toHaveTextContent("Senior Developer");
    expect(copy.querySelectorAll("[data-week-bar]")).toHaveLength(12);
    // Nothing in it is a control: it only follows the pointer.
    expect(copy.querySelector("button, [tabindex]")).toBeNull();
    // Its place keeps the card's size, dashed, with nothing in it.
    expect(benchCard("Person 2")).toHaveAttribute("data-drag-gap");
    expect(benchCard("Person 2")).toHaveClass("border-dashed", "[&>*]:invisible");

    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
    expect(benchCard("Person 2")).not.toHaveAttribute("data-drag-gap");
  });

  it("cancels with Escape", () => {
    const { store } = renderPage();

    drag(benchCard("Person 2"), node("Role 4"), { drop: false });
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });

    expect(memberOf(store, personId(2))).toBeUndefined();
    expect(document.querySelector("[data-drag-ghost]")).toBeNull();
  });

  it("does not drag on a press that does not move", () => {
    const { store } = renderPage();

    fireEvent.pointerDown(benchCard("Person 2"), { ...pointer, clientX: 10, clientY: 10 });
    pointAt(node("Role 4"));
    fireEvent.pointerMove(window, { ...pointer, clientX: 12, clientY: 11 });
    fireEvent.pointerUp(window, { ...pointer, clientX: 12, clientY: 11 });

    expect(memberOf(store, personId(2))).toBeUndefined();
  });

  it("drags with a finger only from the grip, so the bench still scrolls", () => {
    const { store } = renderPage();
    const touch = { ...pointer, pointerType: "touch" };

    fireEvent.pointerDown(benchCard("Person 2"), { ...touch, clientX: 10, clientY: 10 });
    pointAt(node("Role 4"));
    fireEvent.pointerMove(window, { ...touch, clientX: 40, clientY: 40 });
    fireEvent.pointerUp(window, { ...touch, clientX: 40, clientY: 40 });
    expect(memberOf(store, personId(2))).toBeUndefined();

    const grip = benchCard("Person 2").querySelector<HTMLElement>("[data-drag-grip]")!;
    fireEvent.pointerDown(grip, { ...touch, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { ...touch, clientX: 40, clientY: 40 });
    fireEvent.pointerUp(window, { ...touch, clientX: 40, clientY: 40 });
    expect(memberOf(store, personId(2))?.reportsTo).toBe(seatId(4));
  });

  it("does nothing when dropped on the canvas's zoom buttons", () => {
    const { store } = renderPage();

    drag(benchCard("Person 2"), screen.getByRole("button", { name: "Acercar" }));

    expect(memberOf(store, personId(2))).toBeUndefined();
  });

  it("keeps the grip in the name's row, so a long name stops before it", () => {
    renderPage();
    const grip = benchCard("Person 2").querySelector<HTMLElement>("[data-drag-grip]")!;
    expect(grip.parentElement).not.toBe(benchCard("Person 2"));
    expect(grip.parentElement).toContainElement(
      within(benchCard("Person 2")).getByText("Person 2", { selector: ".truncate" }),
    );
  });

  it("does not drag on a press or a scroll inside the open list of weeks", async () => {
    renderPage();
    fireEvent.click(
      within(benchCard("Person 2")).getByRole("button", { name: /^Ver semanas de / }),
    );
    const weeks = screen.getByRole("list", { name: "Carga semanal de Person 2" });

    drag(within(weeks).getAllByRole("listitem")[0]!, node("Role 4"), { drop: false });
    expect(document.querySelector("[data-drag-ghost]")).toBeNull();
    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
  });

  it("offers no grip for someone already on the team", () => {
    renderPage();

    expect(benchCard("Person 2").querySelector("[data-drag-grip]")).not.toBeNull();
    expect(benchCard("Person 1").querySelector("[data-drag-grip]")).toBeNull();
  });
});

describe("dragging an open role from the bench", () => {
  const openRoleCard = (category: string) =>
    [...document.querySelectorAll<HTMLElement>("[data-bench-open-role]")].find(
      (card) => card.closest("div")?.querySelector("h3 span")?.textContent === category,
    )!;
  const openRolesOf = (store: ScenarioStore, categoryId: string) =>
    store
      .getState()
      .history.team.filter(
        (member) => member.personId === null && member.categoryId === categoryId,
      );

  it("adds an open role of the category under the node, as often as it is dropped", () => {
    const { store } = renderPage();
    const before = new Set(openRolesOf(store, SENIOR).map((member) => member.id));

    drag(openRoleCard("Senior Developer"), node("Role 2"));
    drag(openRoleCard("Senior Developer"), canvas());

    const added = openRolesOf(store, SENIOR).filter((member) => !before.has(member.id));
    expect(added).toHaveLength(2);
    expect(added.map((member) => [member.reportsTo, member.projectRole])).toEqual(
      expect.arrayContaining([
        [seatId(2), "Senior Developer"],
        [null, "Senior Developer"],
      ]),
    );
  });

  it("shows the open role and its category under the pointer", () => {
    renderPage();

    drag(openRoleCard("Project Manager"), node("Role 4"), { drop: false });
    expect(document.querySelector("[data-drag-ghost]")).toHaveTextContent(
      "Vacante (Project Manager)",
    );
    expect(openRoleCard("Project Manager")).toHaveAttribute("data-drag-gap");
    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
  });
});

describe("what a drop will do (E-06)", () => {
  const chip = () => document.querySelector("[data-drop-chip]");

  it("fills the node it would drop on, and says on the copy carried who it will report to", () => {
    renderPage();

    drag(benchCard("Person 2"), node("Role 1"), { drop: false });
    expect(node("Role 1")).toHaveClass("border-brand-solid", "bg-selected");
    expect(chip()).toHaveTextContent("Pasará a depender de Person 3");
    // On what is carried, which covers the destination: never under it.
    expect(document.querySelector("[data-drag-ghost]")).toContainElement(chip() as HTMLElement);
    expect(document.querySelectorAll("[data-drop-chip]")).toHaveLength(1);

    // An open role is named by its role.
    pointAt(node("Role 4"));
    fireEvent.pointerMove(window, { ...pointer, clientX: 50, clientY: 50 });
    expect(chip()).toHaveTextContent("Pasará a depender de Role 4");

    fireEvent.pointerUp(window, { ...pointer, clientX: 50, clientY: 50 });
    expect(chip()).toBeNull();
  });

  it("says a person joins the team when dropped on the canvas, and a moved one leads it", () => {
    renderPage();

    drag(benchCard("Person 2"), canvas(), { drop: false });
    expect(chip()).toHaveTextContent("Entrará en el equipo");
    expect(document.querySelector("[data-drag-ghost]")).toContainElement(chip() as HTMLElement);
    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });

    drag(gripOf(node("Role 4"))!, canvas(), { drop: false });
    expect(chip()).toHaveTextContent("Pasará a la cabeza del equipo");
    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
  });

  it("says nothing while the pointer is over no place that takes it", () => {
    renderPage();

    drag(benchCard("Person 2"), document.body, { drop: false });
    expect(chip()).toBeNull();
    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
  });

  it("opens no card's tooltip while a drag goes on: the copy and its chip say enough", async () => {
    const user = userEvent.setup();
    renderPage();
    // Without a drag, hovering a card shows its details.
    await user.hover(node("Role 1"));
    expect(await screen.findByRole("tooltip")).toBeInTheDocument();
    await user.unhover(node("Role 1"));

    drag(benchCard("Person 2"), node("Role 2"), { drop: false });
    await user.hover(node("Role 2"));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
  });

  it("marks, while a drag goes on, the nodes that would not take it", () => {
    renderPage();

    drag(gripOf(node("Role 4"))!, node("Role 2"), { drop: false });
    // Its own report cannot be its manager.
    expect(node("Role 5")).toHaveAttribute("data-drop-blocked");
    expect(node("Role 5")).toHaveClass("border-dashed", "bg-muted");
    expect(node("Role 2")).not.toHaveAttribute("data-drop-blocked");
    // The gap is the gap, not a place it cannot go.
    expect(node("Role 4")).not.toHaveAttribute("data-drop-blocked");

    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
    expect(node("Role 5")).not.toHaveAttribute("data-drop-blocked");
  });
});

describe("dragging inside the tree", () => {
  it("moves an assignment under the node it is dropped on", () => {
    const { store } = renderPage();

    drag(gripOf(node("Role 4"))!, node("Role 2"));

    const designer = store.getState().history.team.find((member) => member.id === seatId(4));
    expect(designer?.reportsTo).toBe(seatId(2));
  });

  it("moves an assignment to the top when dropped on the canvas", () => {
    const { store } = renderPage();

    drag(gripOf(node("Role 4"))!, canvas());

    const designer = store.getState().history.team.find((member) => member.id === seatId(4));
    expect(designer?.reportsTo).toBeNull();
  });

  it("carries a copy of the tree card, and leaves its gap dashed and empty (E-06)", () => {
    renderPage();

    drag(gripOf(node("Role 4"))!, node("Role 2"), { drop: false });
    const copy = document.querySelector<HTMLElement>("[data-drag-ghost] > *")!;
    // In rem, as the layout places the cards (E-04).
    expect(copy.style).toMatchObject({ width: "15rem", height: "8rem" });
    expect(copy).toHaveClass("shadow-lg");
    expect(copy).toHaveTextContent("Role 4");
    expect(copy.querySelector("button, [tabindex]")).toBeNull();
    expect(node("Role 4")).toHaveAttribute("data-drag-gap");
    expect(node("Role 4")).toHaveClass("border-dashed", "[&>*]:invisible");
    // The grip and the menu leave with the rest.
    expect(gripOf(node("Role 4"))).toHaveClass("invisible");

    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });
    expect(node("Role 4")).not.toHaveAttribute("data-drag-gap");
  });

  it("takes no step, and highlights nothing, over its own report", () => {
    const { store } = renderPage();

    drag(gripOf(node("Role 4"))!, node("Role 5"), { drop: false });
    expect(node("Role 5")).not.toHaveAttribute("data-drop-target");
    fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 40 });

    expect(store.getState().history.cursor).toBe(0);
  });
});

describe("where nothing can be dragged", () => {
  it("offers no grips for a chosen scenario", () => {
    renderPage({ chosen: true });

    expect(document.querySelector("[data-drag-grip]")).toBeNull();
    expect(document.querySelector("[data-drop-root]")).toBeNull();
  });

  it("takes no drops on a narrow screen, where the team is read-only", () => {
    const { store } = renderPage({ wide: false });

    expect(gripOf(node("Role 4"))).toBeNull();
    drag(benchCard("Person 2"), node("Role 4"));
    expect(memberOf(store, personId(2))).toBeUndefined();
  });
});
