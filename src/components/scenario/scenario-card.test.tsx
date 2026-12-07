import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { type ScenarioCardViewProps, ScenarioCardView } from "./scenario-card";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// ADR 0017: the scenario's card, at the top of the right panel, as a pull request's header: what
// the scenario is — its name, its project and terms — then its decision box, and its result,
// history and details in tabs. Synthetic names.

const guide: ScenarioCardViewProps = {
  project: {
    id: "p1",
    name: "Customer portal",
    client: "Demo Client",
    pricingModel: "fixed",
    plannedPeriod: null,
    description: null,
  },
  scenario: { name: "Plan A", chosen: false, otherChosen: null },
  span: { start: "2027-04-01", end: "2027-09-29", workingDays: 130 },
  decision: <p>La caja de decisión</p>,
  result: <p>El resultado</p>,
  history: <p>Las revisiones</p>,
};

describe("ScenarioCardView", () => {
  it("names the scenario, under its organization and project, and leaves the page heading to the bar", () => {
    renderWithIntl(<ScenarioCardView {...guide} organization={<span>Consultora Norte</span>} />);

    // The bar's name is the page's h1: it stays when the panel is hidden.
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    const card = screen.getByRole("group", { name: "Plan A" });
    expect(card).toHaveAttribute("id", "scenario-card");
    expect(within(card).getByText("Plan A")).toHaveClass("text-page/tight");
    expect(screen.getByRole("link", { name: "Customer portal" })).toHaveAttribute(
      "href",
      "/projects/p1",
    );
    // The top bar names the organization below lg: the card only from lg.
    expect(screen.getByText("Consultora Norte").parentElement).toHaveClass("max-lg:hidden");
  });

  it("states its terms, then where it stands, in its decision box, and no chip", () => {
    renderWithIntl(<ScenarioCardView {...guide} />);

    const card = screen.getByRole("group", { name: "Plan A" });
    expect(card).toHaveTextContent(
      /Plan A.*Precio cerrado · 1 abr – 29 sept 2027.*La caja de decisión$/,
    );
    // The box says the state (the design system's E-02).
    expect(screen.queryByText(/^(Elegido|Alternativa|Borrador)$/)).not.toBeInTheDocument();
  });

  it("opens on the result, and shows the history and the details on request", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ScenarioCardView {...guide} />);

    const tabs = screen.getByRole("tablist", { name: "Ficha del escenario" });
    expect(
      within(tabs)
        .getAllByRole("tab")
        .map((tab) => tab.textContent),
    ).toEqual(["Resultado", "Historial", "Detalles"]);
    expect(screen.getByText("El resultado")).toBeVisible();

    await user.click(within(tabs).getByRole("tab", { name: "Historial" }));
    expect(screen.getByText("Las revisiones")).toBeVisible();

    await user.click(within(tabs).getByRole("tab", { name: "Detalles" }));
    const details = screen.getByRole("tabpanel");
    expect(details).toHaveTextContent("ProyectoCustomer portal");
    expect(details).toHaveTextContent("Modelo de precioPrecio cerrado");
    expect(details).toHaveTextContent("130 días laborables");
  });

  it("counts the scenario's revisions on its «Historial» tab (E-02)", () => {
    renderWithIntl(<ScenarioCardView {...guide} historyCount={2} />);

    const tabs = screen.getByRole("tablist", { name: "Ficha del escenario" });
    expect(within(tabs).getAllByRole("tab")[1]).toHaveTextContent(/^Historial\s*2$/);
  });

  it("leaves the span out of a scenario without a team", () => {
    renderWithIntl(<ScenarioCardView {...guide} span={null} />);

    expect(screen.getByText("Precio cerrado")).toBeInTheDocument();
  });

  it("speaks the page's locale", () => {
    renderWithIntl(
      <ScenarioCardView
        {...guide}
        project={{ ...guide.project, pricingModel: "time_and_materials" }}
      />,
      { locale: "en" },
    );

    expect(screen.getByRole("tab", { name: "Result" })).toBeInTheDocument();
    expect(screen.getByText(/^Time and materials · /)).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    renderWithIntl(<ScenarioCardView {...guide} />);
    await expectNoAxeViolations();
  });
});
