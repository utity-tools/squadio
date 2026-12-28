import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

import { CardPanel, Kpi, Panel, PanelTitle } from "./panel";

// Structure is drawn with borders and the faintest shadow (ADR 0014): radius 14, --card.

describe("Panel", () => {
  it("is a bordered card without a shadow, and its title", () => {
    render(
      <Panel aria-labelledby="t">
        <PanelTitle id="t">Coste por categoría</PanelTitle>
      </Panel>,
    );

    const panel = screen.getByRole("region", { name: "Coste por categoría" });
    expect(panel).toHaveClass("rounded-xl", "border", "bg-card");
    expect(screen.getByRole("heading", { level: 2 })).toHaveClass("text-heading");
  });
});

describe("CardPanel", () => {
  it("is a card named by its head: the title at the start, its action at the end", async () => {
    render(
      <CardPanel title="Proyectos" action={<button type="button">Ver todos</button>}>
        <ul>
          <li>Customer portal</li>
        </ul>
      </CardPanel>,
    );

    const card = screen.getByRole("region", { name: "Proyectos" });
    expect(card).toHaveClass("rounded-xl", "border", "bg-card");
    const head = screen.getByRole("heading", { level: 2, name: "Proyectos" }).parentElement;
    // Every card's head is as high, with or without an action (I-01).
    expect(head).toHaveClass("min-h-14", "border-b");
    expect(head).toContainElement(screen.getByRole("button", { name: "Ver todos" }));
    expect(card).toHaveTextContent("Customer portal");
    await expectNoAxeViolations();
  });
});

describe("CardPanel's hidden title", () => {
  it("still names the card and its heading, and keeps the head only for an action", async () => {
    render(
      <>
        <CardPanel title="Ocupación" titleHidden>
          <p>Hoy</p>
        </CardPanel>
        <CardPanel
          title="Proyectos"
          titleHidden
          action={<button type="button">Ver todos</button>}
        />
      </>,
    );

    const load = screen.getByRole("region", { name: "Ocupación" });
    const title = screen.getByRole("heading", { level: 2, name: "Ocupación" });
    expect(title.parentElement).toBe(load);
    const list = screen.getByRole("region", { name: "Proyectos" });
    const head = screen.getByRole("button", { name: "Ver todos" }).parentElement;
    expect(head).not.toBe(list);
    expect(head).toContainElement(screen.getByRole("heading", { level: 2, name: "Proyectos" }));
    await expectNoAxeViolations();
  });
});

describe("CardPanel's level", () => {
  it("takes a lower heading where another page draws it", () => {
    render(<CardPanel title="Carga de hoy" level={3} />);

    expect(screen.getByRole("heading", { level: 3, name: "Carga de hoy" })).toBeVisible();
  });

  it("is no region where another page draws several, so their names need not be unique", () => {
    render(
      <>
        <CardPanel title="Proyectos" level={3} region={false} />
        <CardPanel title="Proyectos" level={3} region={false} />
      </>,
    );

    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 3, name: "Proyectos" })).toHaveLength(2);
  });
});

describe("Kpi", () => {
  it("names its figure and sets it in the text's face with even digits", () => {
    render(<Kpi label="Margen" value="18,4 %" />);

    const card = screen.getByText("Margen").closest("[data-slot=kpi]");
    expect(card).toHaveClass("rounded-xl", "border", "bg-card");
    expect(screen.getByText("18,4 %")).toHaveClass("tabular-nums", "text-page");
    expect(screen.getByText("18,4 %")).not.toHaveClass("font-mono");
  });

  it("marks a pending figure with the warning's dashed tint and says it in words", () => {
    render(<Kpi label="Ingresos" value="Pendiente" pending />);

    const card = screen.getByText("Ingresos").closest("[data-slot=kpi]");
    expect(card).toHaveClass("tint-warn", "border-dashed", "border-status-warn");
    expect(screen.getByText("Pendiente")).toHaveClass("text-status-warn-text", "font-sans");
    expect(screen.getByText("Pendiente")).not.toHaveClass("font-mono");
  });
});
