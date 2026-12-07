import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { CategoryCosts } from "./category-costs";
import type { SaveCategoryAction } from "./category-sheet";

// Board 06's «Categorías y costes»: the organization's categories with their costs, read with rate
// access, pending without a rate (rule k) and warned when small (rule j).

// Radix's radio group measures its hidden input; jsdom has no ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const rate = {
  grossAnnualSalaryCents: 5_000_000,
  socialSecurityBasisPoints: 3100,
  otherYearlyCostsCents: 300_000,
  manualCostPerHourCents: null,
  sellRateCents: 6200,
};
const categories = [
  { id: "c-devops", name: "DevOps Engineer", rate },
  { id: "c-pm", name: "Project Manager", rate: null },
];
const people = [
  { id: "p1", categoryId: "c-devops", active: true },
  { id: "p2", categoryId: "c-pm", active: true },
  { id: "p3", categoryId: "c-pm", active: true },
  { id: "p4", categoryId: "c-pm", active: true },
];
const action = vi.fn<SaveCategoryAction>();

const render = (props: Partial<Parameters<typeof CategoryCosts>[0]> = {}) =>
  renderWithIntl(
    <ToastProvider>
      <CategoryCosts
        netAnnualHours={1550}
        categories={categories}
        people={people}
        pricingModel="fixed"
        action={action}
        {...props}
      />
    </ToastProvider>,
  );

const fold = () => screen.getByRole("heading", { name: "Categorías y costes" }).closest("details")!;

describe("CategoryCosts", () => {
  it("says in a toast which category was saved, once the sheet closes", async () => {
    const user = userEvent.setup();
    action.mockResolvedValueOnce({ saved: "DevOps Engineer", error: null, errors: {} });
    render();
    await user.click(fold().querySelector("summary")!);
    await user.click(screen.getByRole("button", { name: "Añadir categoría" }));
    await user.click(screen.getByRole("button", { name: "Guardar categoría" }));

    const said = await screen.findByText("Categoría «DevOps Engineer» guardada");
    expect(said.closest("[aria-live=polite]")).not.toBeNull();
  });

  it("warns in a small category's form too, and only there (rule j)", async () => {
    const user = userEvent.setup();
    render();
    await user.click(fold().querySelector("summary")!);
    await user.click(screen.getByRole("button", { name: "Completar Project Manager" }));
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Categoría pequeña");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Editar DevOps Engineer" }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Categoría pequeña: su coste puede revelar un salario",
    );
  });

  it("is where a pending result's link leads (E-03), and opens when it is", () => {
    window.location.hash = "#costs";
    try {
      render();
      expect(fold().closest("section")).toHaveAttribute("id", "costs");
      expect(fold()).toHaveAttribute("open");
    } finally {
      window.location.hash = "";
    }
  });

  it("folds under its title, which counts what needs attention", async () => {
    render();
    const summary = fold().querySelector("summary")!;
    expect(fold()).not.toHaveAttribute("open");
    expect(summary).toHaveTextContent("2 categorías");
    expect(within(summary).getByText("1 pendiente")).toHaveAttribute("data-tone", "pending");
    expect(within(summary).getByText("1 pequeña")).toHaveAttribute("data-tone", "warn");

    await userEvent.setup().click(summary);
    expect(fold()).toHaveAttribute("open");
  });

  it("counts nothing that needs no attention", () => {
    render({ categories: [categories[0]!], people: [] });
    const summary = fold().querySelector("summary")!;
    expect(summary).toHaveTextContent("1 categoría");
    expect(summary).not.toHaveTextContent(/pendiente|pequeña/);
  });

  it("starts open with no categories, and stays so once it has one", async () => {
    function Page() {
      const [saved, setSaved] = useState<typeof categories>([]);
      return (
        <ToastProvider>
          <CategoryCosts
            netAnnualHours={1550}
            categories={saved}
            people={people}
            pricingModel="fixed"
            action={action}
          />
          <button onClick={() => setSaved(categories)}>save</button>
        </ToastProvider>
      );
    }
    renderWithIntl(<Page />);
    expect(fold()).toHaveAttribute("open");
    await userEvent.setup().click(screen.getByRole("button", { name: "save" }));
    expect(screen.getByRole("row", { name: /DevOps Engineer/ })).toBeInTheDocument();
    expect(fold()).toHaveAttribute("open");
  });

  it("shows each category's fully loaded cost, cost per hour and sell rate", () => {
    render();
    const row = screen.getByRole("row", { name: /DevOps Engineer/ });
    expect(row).toHaveTextContent(/68\.500\s€/);
    expect(row).toHaveTextContent(/44,19\s€\/h/);
    expect(row).toHaveTextContent(/62,00\s€\/h/);
    expect(within(row).getByText("Completa")).toBeInTheDocument();
  });

  it("leaves a category without a rate pending, never at 0, completed from its row (I-06)", () => {
    render();
    const row = screen.getByRole("row", { name: /Project Manager/ });
    const missing = within(row).getByRole("cell", { name: "Falta el coste y la tarifa de venta" });
    expect(missing).toHaveAttribute("colspan", "3");
    expect(missing).toHaveClass("text-status-warn-text");
    expect(row).not.toHaveTextContent("0,00");
    expect(
      within(row).getByRole("button", { name: "Completar Project Manager" }),
    ).toHaveTextContent(/^Completar/);
  });

  it("heads the fold as a card, with adding and importing at its foot (I-06)", () => {
    render();
    const summary = fold().querySelector("summary")!;
    expect(summary).toHaveClass("min-h-14");
    const table = screen.getByRole("table");
    const add = screen.getByRole("button", { name: "Añadir categoría" });
    expect(table.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("warns about a category with 1 or 2 active people only", () => {
    render();
    const warning = "Su coste puede revelar un salario";
    expect(
      within(screen.getByRole("row", { name: /DevOps Engineer/ })).getByText(warning),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: /Project Manager/ })).queryByText(warning),
    ).toBeNull();
  });

  it("marks a manual cost per hour", () => {
    render({
      categories: [{ ...categories[0]!, rate: { ...rate, manualCostPerHourCents: 5000 } }],
    });
    expect(screen.getByRole("row", { name: /DevOps Engineer/ })).toHaveTextContent(
      /50,00\s€\/h\s*\(manual\)/,
    );
  });

  it("offers adding and editing to a member with rate access", () => {
    render();
    expect(screen.getByRole("button", { name: "Añadir categoría" })).toBeInTheDocument();
    // ADR 0016: or importing them from a spreadsheet.
    expect(
      screen.getByRole("link", { name: "Importar desde una hoja de cálculo" }),
    ).toHaveAttribute("href", "/import");
    expect(screen.getByRole("button", { name: "Editar DevOps Engineer" })).toHaveTextContent(
      /^Editar/,
    );
  });

  it("offers no writing to a visitor or the demo", () => {
    render({ action: null });
    expect(screen.queryByRole("button", { name: "Añadir categoría" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Editar|Completar/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Importar/ })).toBeNull();
  });

  it("says what the sell rate is for under each pricing model", () => {
    const { unmount } = render();
    expect(screen.getByText(/solo hace falta para comparar/)).toBeInTheDocument();
    unmount();
    render({ pricingModel: "time_and_materials" });
    expect(screen.getByText(/la tarifa de venta da los ingresos/)).toBeInTheDocument();
  });

  it("says there are no categories yet", () => {
    render({ categories: [] });
    expect(screen.getByText(/Aún no hay categorías/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("has no accessibility violations", async () => {
    render();
    await expectNoAxeViolations();
  });
});
