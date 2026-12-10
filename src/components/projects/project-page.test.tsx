import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PortfolioProject } from "@/lib/portfolio/portfolio";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { ProjectDetails } from "./project-page";

// The project's details under its page bar (board 06), with the planned period and the description. Synthetic names
// and figures.

const portal: PortfolioProject = {
  id: "p1",
  name: "Customer portal",
  client: "Demo Client",
  pricingModel: "fixed",
  plannedPeriod: null,
  description: null,
  price: { cents: 20_000_000 },
  scenarios: [],
};

const withoutRates: PortfolioProject = { ...portal, price: null };

/** The definition after a term of the header. */
const periodOf = (term: string) => screen.getByText(term, { selector: "dt" }).nextElementSibling!;
const plain = (element: Element) => element.textContent?.replace(/[  ]/g, " ") ?? "";

describe("ProjectDetails", () => {
  it("names the pricing model and price, and leaves the name and client to the page bar", () => {
    renderWithIntl(<ProjectDetails project={portal} />);

    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    const details = plain(document.body);
    expect(details).not.toContain("Demo Client");
    expect(screen.getByText("Precio cerrado")).toHaveAttribute("data-slot", "chip");
    expect(details).toContain("200.000 €");
  });

  it("names a time-and-materials budget cap, or says there is none", () => {
    const { unmount } = renderWithIntl(
      <ProjectDetails project={{ ...portal, pricingModel: "time_and_materials" }} />,
    );
    expect(plain(document.body)).toContain("Tope de 200.000 €");
    unmount();

    renderWithIntl(
      <ProjectDetails
        project={{ ...portal, pricingModel: "time_and_materials", price: { cents: null } }}
      />,
    );
    expect(screen.getByText("Sin tope")).toBeInTheDocument();
  });

  it("says a fixed price is missing", () => {
    renderWithIntl(<ProjectDetails project={{ ...portal, price: { cents: null } }} />);

    expect(screen.getByText("Falta el precio")).toHaveAttribute("data-tone", "pending");
  });

  it("shows the planned period and the description, the same without rate access", () => {
    const planned = {
      ...withoutRates,
      plannedPeriod: { start: "2027-04-01", end: "2027-09-30" },
      description: "A portal for the bank's clients.\nPhase one.",
    };
    renderWithIntl(<ProjectDetails project={planned} />);

    expect(plain(periodOf("Periodo previsto"))).toBe("1 abr – 30 sept 2027");
    const description = screen.getByText(/A portal for the bank's clients/);
    expect(description).toHaveTextContent("A portal for the bank's clients. Phase one.", {
      normalizeWhitespace: true,
    });
    expect(description).toHaveClass("whitespace-pre-line");
  });

  it("shows neither without a planned period or a description", () => {
    renderWithIntl(<ProjectDetails project={portal} />);

    expect(screen.queryByText("Periodo previsto")).toBeNull();
  });

  it("speaks English under /en", () => {
    renderWithIntl(
      <ProjectDetails
        project={{ ...portal, plannedPeriod: { start: "2027-04-01", end: "2027-09-30" } }}
      />,
      { locale: "en" },
    );

    expect(plain(periodOf("Planned period"))).toBe("Apr 1 – Sep 30, 2027");
  });

  it("shows no price without rate access", () => {
    renderWithIntl(<ProjectDetails project={withoutRates} />);

    expect(plain(document.body)).not.toMatch(/€|Precio:|Falta/);
    expect(screen.getByText("Precio cerrado")).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    renderWithIntl(<ProjectDetails project={portal} />);

    await expectNoAxeViolations();
  });
});
