import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { REVISION_NAME_ID, RevisionBarName, type RevisionBarNameProps } from "./revision-header";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// ADR 0017: the revision page's bar names the revision, the page's h1, and leads to a newer one.
// The card on the right says the rest. Synthetic data only.

const FIRST = "6d656d6f-0000-4000-8000-000000000501";
const SECOND = "6d656d6f-0000-4000-8000-000000000502";

const props = (latest = { id: FIRST, number: 1 }, query = ""): RevisionBarNameProps => ({
  revision: { id: FIRST, number: 1, latest },
  scenarioName: "Plan A",
  query,
});

describe("RevisionBarName", () => {
  it("names the scenario and the revision as the page's heading, which can take the focus", () => {
    renderWithIntl(<RevisionBarName {...props()} />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("Plan A · Revisión 1");
    expect(heading).toHaveAttribute("id", REVISION_NAME_ID);
    expect(heading).toHaveAttribute("tabindex", "-1");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("leads to the newest revision when there is one, keeping the query", () => {
    renderWithIntl(<RevisionBarName {...props({ id: SECOND, number: 2 }, "?access=none")} />);

    expect(screen.getByRole("link", { name: "Más nueva: revisión 2" })).toHaveAttribute(
      "href",
      `/revisions/${SECOND}?access=none`,
    );
  });

  it("reads in English, with no accessibility violations", async () => {
    renderWithIntl(<RevisionBarName {...props({ id: SECOND, number: 2 })} />, { locale: "en" });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Plan A · Revision 1");
    expect(screen.getByRole("link", { name: "Newer: revision 2" })).toBeTruthy();
    await expectNoAxeViolations();
  });
});
