import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { CHOSEN_CHIP_ID, RevisionCard, type RevisionCardProps } from "./revision-card";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// docs/domain.md, "Sharing a revision", and ADR 0017: the revision's card says which revision it
// is, who made it, when and why, whether it is the chosen one, and when the scenario has a newer
// one, without saying what changed; then its result and the history in tabs. Synthetic data only.

const SCENARIO = "6d656d6f-0000-4000-8000-000000000200";
const PROJECT = "6d656d6f-0000-4000-8000-000000000100";
const FIRST = "6d656d6f-0000-4000-8000-000000000501";
const SECOND = "6d656d6f-0000-4000-8000-000000000502";

const props = (overrides: Partial<RevisionCardProps["revision"]> = {}): RevisionCardProps => ({
  revision: {
    id: FIRST,
    scenarioId: SCENARIO,
    number: 1,
    madeAt: new Date("2026-10-28T12:00:00Z"),
    reason: "saved",
    author: "Ada Synthetic",
    latest: { id: FIRST, number: 1 },
    chosen: null,
    scenario: { name: "Plan A", version: 3, project: { id: PROJECT, name: "Customer portal" } },
    ...overrides,
  },
  anonymous: "formerMember",
  query: "",
  result: <p>El resultado</p>,
  history: <p>Las revisiones</p>,
});

const plain = (element: Element) =>
  (element.textContent ?? "").replace(/[\u00a0\u202f\u2009]/g, " ");

describe("RevisionCard", () => {
  it("names the revision, with who made it, when in Madrid and why, and that it is read only", () => {
    renderWithIntl(<RevisionCard {...props()} organization={<span>Consultora Norte</span>} />);

    // The bar's name is the page's h1: it stays when the panel is hidden.
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.getByText("Revisión 1")).toHaveClass("text-page/tight");
    expect(plain(screen.getByTestId("revision-meta"))).toMatch(
      /^28 oct 2026, 13:00.*Ada Synthetic.*guardada$/,
    );
    expect(screen.getByText("Solo lectura: una revisión nunca cambia.")).toBeTruthy();
    expect(screen.getByText("Consultora Norte").parentElement).toHaveClass("max-lg:hidden");
  });

  it("links to its project and scenario, keeping the query", () => {
    renderWithIntl(<RevisionCard {...props()} query="?access=none" />);

    expect(screen.getByRole("link", { name: "Customer portal" })).toHaveAttribute(
      "href",
      `/projects/${PROJECT}?access=none`,
    );
    expect(screen.getByRole("link", { name: "Plan A" })).toHaveAttribute(
      "href",
      `/scenarios/${SCENARIO}?access=none`,
    );
  });

  it("says it is the chosen revision, in a chip that can take the focus, still read only", () => {
    renderWithIntl(<RevisionCard {...props({ chosen: { id: FIRST, number: 1 } })} />);

    const chip = screen.getByText("Revisión elegida");
    expect(chip).toHaveAttribute("id", CHOSEN_CHIP_ID);
    expect(chip).toHaveAttribute("tabindex", "-1");
    expect(chip).toHaveAttribute("data-tone", "chosen");
    // Its focus is seen: a keyboard choice lands here.
    expect(chip).not.toHaveClass("outline-none");
    expect(screen.getByText("Solo lectura: una revisión nunca cambia.")).toBeTruthy();
  });

  it("names and links another chosen revision", () => {
    renderWithIntl(<RevisionCard {...props({ chosen: { id: SECOND, number: 2 } })} />);

    expect(screen.queryByText("Revisión elegida")).toBeNull();
    expect(screen.getByText(/La revisión elegida de este escenario es la 2/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ver la revisión 2" })).toHaveAttribute(
      "href",
      `/revisions/${SECOND}`,
    );
  });

  it("says when the scenario has a newer revision and links to it, not what changed", () => {
    const { unmount } = renderWithIntl(<RevisionCard {...props()} />);
    expect(screen.queryByRole("note")).toBeNull();
    unmount();

    renderWithIntl(<RevisionCard {...props({ latest: { id: SECOND, number: 2 } })} />);
    const note = screen.getByRole("note");
    expect(plain(note)).toBe("Este escenario tiene una revisión más nueva. Ver la revisión 2");
    expect(within(note).getByRole("link")).toHaveAttribute("href", `/revisions/${SECOND}`);
  });

  it("opens on the result, and the arrow keys reach the history", async () => {
    renderWithIntl(<RevisionCard {...props()} />);
    const user = userEvent.setup();

    expect(screen.getByRole("tablist", { name: "Ficha de la revisión" })).toBeTruthy();
    expect(screen.getByRole("tabpanel", { name: "Resultado" })).toHaveTextContent("El resultado");
    await user.click(screen.getByRole("tab", { name: "Resultado" }));
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tabpanel", { name: "Historial" })).toHaveTextContent("Las revisiones");
  });

  it("names a revision without author as the page's anonymous author, in English too", () => {
    renderWithIntl(<RevisionCard {...props({ author: null })} anonymous="visitor" />, {
      locale: "en",
    });

    expect(screen.getByText("Revision 1")).toBeTruthy();
    expect(plain(screen.getByTestId("revision-meta"))).toContain("visitor");
    expect(screen.getByText("Read only: a revision never changes.")).toBeTruthy();
  });

  it("has no accessibility violations", async () => {
    renderWithIntl(
      <RevisionCard
        {...props({ latest: { id: SECOND, number: 2 }, chosen: { id: SECOND, number: 2 } })}
      />,
    );
    await expectNoAxeViolations();
  });
});
