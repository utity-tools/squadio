import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { REVISION_NAME_ID, RevisionNameBar, type RevisionNameBarProps } from "./revision-header";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// ADR 0017: the revision page's bar names the revision, the page's h1, and leads to a newer one.
// The card on the right says the rest. Synthetic data only.

const PROJECT = "6d656d6f-0000-4000-8000-000000000100";
const SCENARIO = "6d656d6f-0000-4000-8000-000000000200";
const FIRST = "6d656d6f-0000-4000-8000-000000000501";
const SECOND = "6d656d6f-0000-4000-8000-000000000502";

const props = (latest = { id: FIRST, number: 1 }, query = ""): RevisionNameBarProps => ({
  revision: {
    id: FIRST,
    scenarioId: SCENARIO,
    number: 1,
    latest,
    scenario: { name: "Plan A", version: 3, project: { id: PROJECT, name: "Customer portal" } },
  },
  scenarioName: "Plan A",
  query,
});

describe("RevisionNameBar", () => {
  it("names the scenario and the revision as the page's heading, which can take the focus", () => {
    renderWithIntl(<RevisionNameBar {...props()} />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("Plan A · Revisión 1");
    expect(heading).toHaveAttribute("id", REVISION_NAME_ID);
    expect(heading).toHaveAttribute("tabindex", "-1");
    expect(screen.queryByRole("link", { name: /^Más nueva/ })).toBeNull();
  });

  it("leads back to its project and scenario, keeping the query", () => {
    renderWithIntl(<RevisionNameBar {...props(undefined, "?access=none")} />);

    const trail = within(screen.getByRole("navigation", { name: "Ruta de navegación" }));
    expect(trail.getAllByRole("listitem").map((crumb) => crumb.textContent)).toEqual([
      "Proyectos",
      "Customer portal",
      "Plan A",
      "Revisión 1",
    ]);
    expect(trail.getByRole("link", { name: "Customer portal" })).toHaveAttribute(
      "href",
      `/projects/${PROJECT}?access=none`,
    );
    expect(trail.getByRole("link", { name: "Plan A" })).toHaveAttribute(
      "href",
      `/scenarios/${SCENARIO}?access=none`,
    );
  });

  it("leads to the newest revision when there is one, keeping the query", () => {
    renderWithIntl(<RevisionNameBar {...props({ id: SECOND, number: 2 }, "?access=none")} />);

    expect(screen.getByRole("link", { name: "Más nueva: revisión 2" })).toHaveAttribute(
      "href",
      `/revisions/${SECOND}?access=none`,
    );
  });

  it("reads in English, with no accessibility violations", async () => {
    renderWithIntl(<RevisionNameBar {...props({ id: SECOND, number: 2 })} />, { locale: "en" });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Plan A · Revision 1");
    expect(screen.getByRole("link", { name: "Newer: revision 2" })).toBeTruthy();
    await expectNoAxeViolations();
  });
});
