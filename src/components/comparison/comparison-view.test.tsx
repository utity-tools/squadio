import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { type Comparison, compareScenarios } from "@/lib/comparison/compare";
import {
  PLAN_A,
  PLAN_C,
  compared,
  guidePlans,
  planView,
  withoutRateAccess,
} from "@/lib/comparison/comparison.fixtures";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { ComparisonView } from "./comparison-view";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// docs/domain.md, "Comparing scenarios" and "What it shows first": Plans A, B and C of the
// comparison examples. The design system's drawing is s-01.

const plain = (element: Element | null | undefined) =>
  element?.textContent?.replace(/[  ]/g, " ") ?? "";

const table = () => screen.getByRole("table", { name: "Comparación" });

/** The cells of the visible row named `name`, the `nth` one when several share it. */
const rowOf = (name: string, nth = 0) => {
  const row = within(table())
    .getAllByRole("rowheader")
    .filter((header) => plain(header) === name)
    [nth]?.closest("tr");
  if (!row) throw new Error(`no row ${name}`);
  return [...row.querySelectorAll("td")].map(plain);
};

const rowNames = () => within(table()).getAllByRole("rowheader").map(plain);

/** A scenario's head, the baseline's first. */
const head = (index: number) => within(table()).getAllByRole("columnheader")[index + 1];

const showEveryLine = async () =>
  userEvent.setup().click(screen.getByRole("button", { name: "Cambios", pressed: true }));

const timeAndMaterials = (comparison: Comparison): Comparison => ({
  ...comparison,
  project: { ...comparison.project, pricingModel: "time_and_materials" },
});

const withoutAccess = () =>
  compareScenarios(
    guidePlans().map(({ id, revision, view }) => compared(id, withoutRateAccess(view), revision)),
  );

describe("ComparisonView: the heads", () => {
  it("leads each column with the effective rate at a fixed price and reads its difference", () => {
    renderWithIntl(<ComparisonView comparison={compareScenarios(guidePlans())} />);

    expect(plain(head(0))).toMatch(/^Referencia.*Plan A.*Tarifa efectiva82,05 €\/h$/);
    expect(plain(head(1))).toMatch(/^Frente a Plan A.*Plan B/);
    expect(plain(head(1))).toMatch(/Sin cambio/);
    expect(plain(head(2))).toMatch(/98,46 €\/h\+16,41 €\/h · mejor$/);
  });

  it("leads with net margin and its % in T&M", () => {
    renderWithIntl(
      <ComparisonView comparison={timeAndMaterials(compareScenarios(guidePlans()))} />,
    );

    expect(plain(head(1))).toMatch(
      /Margen neto73\.238,96 € · 36,62 %\+13\.030,01 € · \+6,52 pp · mejor/,
    );
    expect(rowOf("De un vistazo")[1]).toMatch(/Tarifa efectiva: 82,05 €\/hEn objetivo$/);
  });

  it("keeps the rest of each scenario in a first row, whatever the filter hides", async () => {
    renderWithIntl(<ComparisonView comparison={compareScenarios(guidePlans())} />);

    expect(rowNames()[0]).toBe("De un vistazo");
    const [baseline, , third] = rowOf("De un vistazo");
    expect(baseline).toMatch(/^ElegidoRevisión 1\d+ personas/);
    expect(third).toMatch(/personas.*Margen neto: 82\.920,29 € · 41,46 %En objetivo$/);

    await showEveryLine();
    expect(rowNames()[0]).toBe("De un vistazo");
  });

  it("says which figure is missing and gives no difference", () => {
    renderWithIntl(
      <ComparisonView
        comparison={timeAndMaterials(compareScenarios(guidePlans({ unrated: ["junior"] })))}
      />,
    );

    // The head stays low: it says there is no figure, and the row under it why.
    expect(plain(head(1))).toMatch(/Margen netoPendiente$/);
    const [baseline, second] = rowOf("De un vistazo");
    expect(second).toMatch(/Falta el coste de Junior Developer/);
    expect(second).toMatch(/Sin diferencia: falta el margen neto de Plan B/);
    expect(baseline).not.toMatch(/Falta|Sin diferencia/);
  });

  it("opens each scenario from its ⋯, keeping the access", async () => {
    renderWithIntl(
      <ComparisonView comparison={compareScenarios(guidePlans())} access="?access=none" />,
    );

    const actions = within(head(1)!).getByRole("button", { name: "Acciones de Plan B" });
    await userEvent.setup().click(actions);
    expect(screen.getByRole("menuitem", { name: "Abrir Plan B" })).toHaveAttribute(
      "href",
      "/scenarios/B?access=none",
    );
  });

  it("says that a chosen scenario shows its revision", () => {
    renderWithIntl(<ComparisonView comparison={compareScenarios(guidePlans())} />);

    expect(screen.getByText(/Plan A está elegido/)).toBeInTheDocument();
  });
});

describe("ComparisonView: the lines", () => {
  it("shows only what changes, says how many lines fold, and every line on demand", async () => {
    renderWithIntl(<ComparisonView comparison={compareScenarios(guidePlans())} />);

    expect(screen.getByText("12 líneas iguales, plegadas")).toBeInTheDocument();
    expect(rowNames()).not.toContain("Ingresos");
    expect(rowNames()).not.toContain("Project Manager");
    expect(rowOf("Coste total")).toEqual([
      "139.791,05 €",
      "126.761,04 €−13.030,01 €",
      "117.079,71 €−22.711,34 €",
    ]);

    await showEveryLine();

    expect(screen.getByText("Todas las líneas")).toBeInTheDocument();
    expect(rowOf("Ingresos")[1]).toBe("200.000,00 €Sin cambio");
    expect(rowOf("Margen neto")).toEqual([
      "60.208,95 € · 30,1 %",
      "73.238,96 € · 36,62 %+13.030,01 € · +6,52 pp",
      "82.920,29 € · 41,46 %+22.711,34 € · +11,36 pp",
    ]);
    expect(rowNames()).toContain("Project Manager");
  });

  it("says a category is not on a team, never 0 €, and still gives its difference", () => {
    renderWithIntl(<ComparisonView comparison={compareScenarios(guidePlans())} />);

    expect(rowOf("Frontend Developer")[1]).toBe("No está en este equipo−30.413,71 €");
  });

  it("warns that a small category's cost may reveal a salary (rule j)", () => {
    const small = { smallCategories: [{ categoryId: "devops", activePeople: 1 as const }] };
    renderWithIntl(
      <ComparisonView
        comparison={compareScenarios([
          compared("A", planView("Plan A", PLAN_A, small)),
          compared("C", planView("Plan C", PLAN_C, small)),
        ])}
      />,
    );

    expect(
      within(table()).getByRole("rowheader", { name: /^DevOps Engineer.*salario/ }),
    ).toHaveTextContent("Categoría pequeña: su coste puede revelar un salario");
  });

  it("gives no difference for an undetermined figure and says which column lacks it", () => {
    renderWithIntl(
      <ComparisonView comparison={compareScenarios(guidePlans({ unrated: ["junior"] }))} />,
    );

    expect(rowOf("Coste de personal")[1]).toBe(
      "PendienteFalta el coste de Junior DeveloperSin diferencia: falta la cifra de Plan B",
    );
    expect(rowOf("Estado del margen")[1]).toBe("Sin estado");
  });

  it("says so when no line changes", () => {
    renderWithIntl(
      <ComparisonView
        comparison={compareScenarios([
          compared("A", planView("Plan A", PLAN_A, { chosen: true })),
          compared("A2", planView("Plan A2", PLAN_A)),
        ])}
      />,
    );

    expect(screen.getByText("Ninguna línea cambia entre estos escenarios.")).not.toHaveClass(
      "sr-only",
    );
    expect(plain(head(1))).toMatch(/Sin cambio/);
  });

  it("folds the same lines again when the filter goes back on", async () => {
    renderWithIntl(<ComparisonView comparison={compareScenarios(guidePlans())} />);
    await showEveryLine();
    const filter = screen.getByRole("button", { name: "Cambios", pressed: false });

    await userEvent.setup().click(filter);

    expect(filter).toHaveAttribute("aria-pressed", "true");
    expect(filter).toHaveAccessibleDescription("12 líneas iguales, plegadas");
    expect(rowNames()).not.toContain("Ingresos");
  });

  it("names the category in each of its lines, as its title has no cells", () => {
    renderWithIntl(<ComparisonView comparison={compareScenarios(guidePlans())} />);

    expect(rowNames()).toContain("Horas nominales, Junior Developer");
  });

  it("has no axe violations with rate access, folded and whole", async () => {
    renderWithIntl(
      <ComparisonView comparison={compareScenarios(guidePlans({ unrated: ["junior"] }))} />,
    );
    await expectNoAxeViolations();
    await showEveryLine();
    await expectNoAxeViolations();
  });
});

describe("ComparisonView: which scenario faces the baseline", () => {
  const picker = () => screen.queryByRole("radiogroup", { name: "Escenario que se compara" });

  it("offers a picker with three scenarios, not with two", () => {
    const { unmount } = renderWithIntl(
      <ComparisonView comparison={compareScenarios(guidePlans().slice(0, 2))} />,
    );
    expect(picker()).toBeNull();
    unmount();

    renderWithIntl(<ComparisonView comparison={compareScenarios(guidePlans())} />);
    const options = within(picker()!).getAllByRole("radio");
    expect(options.map(plain)).toEqual(["Plan B", "Plan C"]);
    expect(options[0]).toBeChecked();
  });
});

describe("ComparisonView: without rate access", () => {
  it("keeps hours and people, with no figure in the heads and no money", async () => {
    const { container } = renderWithIntl(<ComparisonView comparison={withoutAccess()} />);

    expect(container.textContent).not.toMatch(/€|Tarifa efectiva|Margen/);
    expect(rowOf("De un vistazo")[0]).toMatch(/^ElegidoRevisión 1\d+ personas$/);
    expect(rowOf("Person junior-1")[1]).toMatch(/^Entra/);
    expect(rowOf("Person frontend-1")[1]).toBe("SaleNo está en este equipo");
    expect(rowOf("Horas efectivas")[2]).toBe("2031,25 h−406,25 h");
    expect(screen.getByText("6 líneas iguales, plegadas")).toBeInTheDocument();
    await expectNoAxeViolations();
  });
});
