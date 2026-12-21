import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubScreen } from "@/test/navigation";
import { renderWithIntl } from "@/test/render";

import { EditorTabPanels, EditorTabs, TeamPanel } from "./editor-tabs";

vi.mock("@/components/team-views/editor-width", () => import("@/test/editor-width"));

// ADR 0019: the team is drawn once. Narrow it is a tab of the card, in the card's place; wide it
// stands beside the card, always shown, and is no tab.

afterEach(() => {
  vi.unstubAllGlobals();
});

function open({ wide }: { wide: boolean }) {
  const size = stubScreen({ wide });
  renderWithIntl(
    <EditorTabs>
      <EditorTabPanels
        label="Ficha"
        tabs={[
          { value: "result", name: "Resultado", content: <p>El resultado</p> },
          { value: "history", name: "Historial", content: <p>Las revisiones</p> },
        ]}
      />
      <TeamPanel>
        <p>El árbol</p>
      </TeamPanel>
    </EditorTabs>,
  );
  return size;
}

const tab = (name: string) => screen.getByRole("tab", { name });
const names = () => screen.getAllByRole("tab").map(({ textContent }) => textContent);
const team = () => screen.getByText("El árbol").parentElement;

describe("EditorTabs", () => {
  it("narrow, has the team as the card's second tab, and opens on the result", async () => {
    open({ wide: false });
    expect(names()).toEqual(["Resultado", "Equipo", "Historial"]);
    expect(tab("Resultado")).toHaveAttribute("aria-selected", "true");
    expect(team()).toHaveAttribute("data-state", "inactive");

    await userEvent.click(tab("Equipo"));
    const panel = screen.getByRole("tabpanel", { name: "Equipo" });
    expect(panel).toBe(team());
    expect(panel).toHaveAttribute("data-state", "active");
    expect(tab("Equipo")).toHaveAttribute("aria-controls", panel.id);
    expect(screen.queryByText("El resultado")).toBeNull();
  });

  it("wide, has the team in a region of its own, never a tab's panel", () => {
    open({ wide: true });
    expect(screen.getByRole("region", { name: "Equipo" })).toBe(team());
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByText("El resultado")).toBeInTheDocument();
  });

  it("shows the result when the team moves beside the card, and the team again when it is back", async () => {
    const size = open({ wide: false });
    await userEvent.click(tab("Equipo"));

    act(() => size.resize(true));
    expect(tab("Resultado")).toHaveAttribute("aria-selected", "true");
    expect(tab("Resultado")).toHaveFocus();
    expect(screen.getByText("El resultado")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Equipo" })).toBe(team());

    act(() => size.resize(false));
    expect(tab("Equipo")).toHaveAttribute("aria-selected", "true");
  });

  it("holds both in the page's main", () => {
    open({ wide: true });
    const main = screen.getByRole("main");
    expect(main).toContainElement(screen.getByRole("tablist", { name: "Ficha" }));
    expect(main).toContainElement(team());
  });
});
