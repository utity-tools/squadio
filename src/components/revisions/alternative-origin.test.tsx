import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { AlternativeOrigin, type AlternativeOriginProps } from "./alternative-origin";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// docs/domain.md, "Derived alternative" and "Retention": an alternative says which revision it came
// from and who proposed it, in one line of the scenario's card, as a pull request's «wants to
// merge … from …» (ADR 0017); once that revision is deleted, that it came from a deleted one, and
// without an author, «antiguo miembro». Synthetic data only.

const REVISION = "6d656d6f-0000-4000-8000-000000000501";

const props = (
  overrides: Partial<AlternativeOriginProps["origin"]> = {},
): AlternativeOriginProps => ({
  origin: {
    revision: {
      id: REVISION,
      number: 2,
      scenarioId: "6d656d6f-0000-4000-8000-000000000301",
      scenarioName: "Plan A",
    },
    author: "Ada Synthetic",
    derivedAt: new Date("2026-10-28T12:00:00Z"),
    ...overrides,
  },
  anonymous: "formerMember",
  query: "",
});

const plain = (element: Element) => (element.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");

describe("AlternativeOrigin", () => {
  it("links to the revision it came from, with who proposed it and when in Madrid", async () => {
    renderWithIntl(<AlternativeOrigin {...props()} query="?access=none" />);

    const note = screen.getByRole("note");
    expect(plain(note)).toMatch(
      /^Ada Synthetic propuso esta alternativa a partir de Plan A · revisión 2.*28 oct 2026, 13:00$/,
    );
    expect(screen.getByRole("link", { name: "Plan A · revisión 2" }).getAttribute("href")).toBe(
      `/revisions/${REVISION}?access=none`,
    );
    // A link inside a sentence is told by more than its colour (WCAG 1.4.1).
    expect(screen.getByRole("link", { name: "Plan A · revisión 2" })).toHaveClass("underline");
    await expectNoAxeViolations();
  });

  it("says it came from a deleted revision, and names a former member or a visitor", () => {
    const { unmount } = renderWithIntl(
      <AlternativeOrigin {...props({ revision: null, author: null })} />,
    );
    expect(plain(screen.getByRole("note"))).toMatch(
      /^Alternativa de una revisión eliminada.*propuesta por antiguo miembro/,
    );
    expect(screen.queryByRole("link")).toBeNull();
    unmount();

    renderWithIntl(<AlternativeOrigin {...props({ author: null })} anonymous="visitor" />);
    expect(plain(screen.getByRole("note"))).toMatch(/^visitante propuso esta alternativa/);
  });

  it("reads in English", () => {
    renderWithIntl(<AlternativeOrigin {...props()} />, { locale: "en" });
    expect(plain(screen.getByRole("note"))).toMatch(
      /^Ada Synthetic proposed this alternative from Plan A · revision 2/,
    );
  });
});
