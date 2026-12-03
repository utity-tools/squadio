import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/test/render";

import { CompareWithOrigin } from "./compare-with-origin";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// ADR 0017, 2026-12-03 (choosing from the comparison), and the design system's I-08: an
// alternative's box compares it with the scenario whose revision it came from, that one first.

const origin = { scenarioId: "plan-b", scenarioName: "Plan B" };

describe("CompareWithOrigin", () => {
  it("opens the comparison with the origin's scenario as the baseline", () => {
    renderWithIntl(<CompareWithOrigin projectId="portal" scenarioId="plan-c" origin={origin} />);

    const link = screen.getByRole("link", { name: "Comparar con Plan B" });
    expect(link).toHaveAttribute("href", "/projects/portal/compare?s=plan-b&s=plan-c");
    expect(link).toHaveTextContent(/^Comparar/);
  });

  it("keeps the page's ?access=none", () => {
    renderWithIntl(
      <CompareWithOrigin
        projectId="portal"
        scenarioId="plan-c"
        origin={origin}
        query="?access=none"
      />,
    );

    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/projects/portal/compare?s=plan-b&s=plan-c&access=none",
    );
  });

  it("speaks English under /en", () => {
    renderWithIntl(<CompareWithOrigin projectId="portal" scenarioId="plan-c" origin={origin} />, {
      locale: "en",
    });
    expect(screen.getByRole("link", { name: "Compare with Plan B" })).toBeInTheDocument();
  });
});
