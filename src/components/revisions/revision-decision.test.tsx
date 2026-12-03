import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { ChoiceSide } from "@/lib/revisions/choice-side";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { REVISION_NAME_ID } from "./revision-header";
import { RevisionDecision, type RevisionDecisionProps } from "./revision-decision";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// ADR 0017, 2026-12-03, and the design system's I-08: a revision's card says where it stands —
// the chosen one, saved without a team, or read only, with the newer or the chosen revision to
// see — and offers to choose it. Synthetic data only.

const FIRST = "6d656d6f-0000-4000-8000-000000000501";
const SECOND = "6d656d6f-0000-4000-8000-000000000502";

const ENTERING: ChoiceSide = {
  scenario: { id: "plan-a", name: "Plan A" },
  number: 1,
  netMarginCents: 3_800_000,
  netMarginBasisPoints: 3170,
  status: "green",
};

const revision = (
  overrides: Partial<RevisionDecisionProps["revision"]> = {},
): RevisionDecisionProps["revision"] => ({
  id: FIRST,
  number: 1,
  latest: { id: FIRST, number: 1 },
  chosen: null,
  scenario: { name: "Plan A", version: 3, project: { id: "p1", name: "Customer portal" } },
  ...overrides,
});

const choose: NonNullable<RevisionDecisionProps["choose"]> = {
  baseVersion: 3,
  preview: async () => ({ ok: true, changes: [], leaving: null, entering: ENTERING }),
  send: async () => ({ ok: true }),
};

const renderBox = (props: Partial<RevisionDecisionProps> = {}, locale: "es" | "en" = "es") =>
  renderWithIntl(<RevisionDecision revision={revision()} empty={false} query="" {...props} />, {
    locale,
  });

const box = () => screen.getByRole("group");

describe("RevisionDecision", () => {
  it("says a revision is read only, and offers to choose it", async () => {
    renderBox({ choose });

    expect(box()).toHaveAttribute("id", "revision-decision");
    expect(box()).toHaveAccessibleName("Revisión 1 · solo lectura");
    expect(box()).toHaveTextContent("Una revisión nunca cambia.");
    expect(within(box()).getByRole("button", { name: "Elegir esta revisión" })).toBeTruthy();
    await expectNoAxeViolations();
  });

  it("offers nothing to whoever may not choose", () => {
    renderBox();

    expect(within(box()).queryByRole("button")).toBeNull();
    expect(box().querySelector("[data-slot=decision-actions]")).toBeNull();
  });

  it("says the scenario has a newer revision and links to it, keeping the query", () => {
    renderBox({ revision: revision({ latest: { id: SECOND, number: 2 } }), query: "?access=none" });

    expect(box()).toHaveTextContent("Este escenario tiene una revisión más nueva.");
    expect(within(box()).getByRole("link", { name: "Ver la revisión 2" })).toHaveAttribute(
      "href",
      `/revisions/${SECOND}?access=none`,
    );
  });

  it("names and links another chosen revision", () => {
    renderBox({ revision: revision({ chosen: { id: SECOND, number: 2 } }), choose });

    expect(box()).toHaveAccessibleName("Revisión 1 · solo lectura");
    expect(box()).toHaveTextContent("La revisión elegida de este escenario es la 2.");
    expect(within(box()).getByRole("link", { name: "Ver la revisión 2" })).toHaveAttribute(
      "href",
      `/revisions/${SECOND}`,
    );
  });

  it("links to both a newer and another chosen revision, the newest first", () => {
    const THIRD = "6d656d6f-0000-4000-8000-000000000503";
    renderBox({
      revision: revision({ latest: { id: THIRD, number: 3 }, chosen: { id: SECOND, number: 2 } }),
    });

    expect(box()).toHaveTextContent(
      "Este escenario tiene una revisión más nueva. La revisión elegida de este escenario es la 2.",
    );
    expect(
      within(box())
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Ver la revisión 3", "Ver la revisión 2"]);
  });

  it("says the chosen revision is the project's commitment, with nothing to choose", () => {
    renderBox({ revision: revision({ chosen: { id: FIRST, number: 1 } }), choose });

    expect(box()).toHaveAccessibleName("Revisión 1 · la elegida");
    expect(box()).toHaveTextContent("Es el compromiso de Customer portal.");
    expect(within(box()).queryByRole("button")).toBeNull();
  });

  it("says a revision saved without a team cannot be chosen", () => {
    renderBox({ empty: true, choose });

    expect(box()).toHaveAccessibleName("Revisión sin equipo");
    expect(box()).toHaveTextContent("Se guardó vacía: no se puede elegir.");
    expect(within(box()).queryByRole("button")).toBeNull();
  });

  it("speaks English under /en", () => {
    renderBox({ revision: revision({ chosen: { id: FIRST, number: 1 } }) }, "en");

    expect(box()).toHaveAccessibleName("Revision 1 · the chosen one");
    expect(box()).toHaveTextContent("It is Customer portal's commitment.");
  });

  /** The page, which shows the revision chosen once the action answers. */
  function Page({ name = false }: { name?: boolean }) {
    const [chosen, setChosen] = useState<{ id: string; number: number } | null>(null);
    return (
      <>
        {name && (
          <h1 id={REVISION_NAME_ID} tabIndex={-1}>
            Plan A · Revisión 1
          </h1>
        )}
        <RevisionDecision
          revision={revision({ chosen })}
          empty={false}
          query=""
          choose={{
            ...choose,
            send: async () => {
              setChosen({ id: FIRST, number: 1 });
              return { ok: true };
            },
          }}
        />
      </>
    );
  }

  const chooseIt = async () => {
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Elegir esta revisión" }));
    const dialog = within(await screen.findByRole("dialog"));
    await dialog.findByText("Nada ha cambiado desde que se hizo");
    await user.click(dialog.getByRole("button", { name: "Elegir la revisión 1" }));
  };

  it("moves the focus to the box and says so once the page shows it chosen", async () => {
    renderWithIntl(<Page />);
    await chooseIt();

    expect(box()).toHaveFocus();
    expect(box()).toHaveAccessibleName("Revisión 1 · la elegida");
    expect(screen.getByRole("status")).toHaveTextContent("Revisión 1 elegida.");
  });

  it("moves the focus to the bar's name when the box cannot take it, the panel hidden", async () => {
    renderWithIntl(<Page name />);
    const card = box();
    // The panel hides as the choice is made: its box can no longer take the focus.
    card.focus = () => {};
    await chooseIt();

    expect(screen.getByRole("heading")).toHaveFocus();
  });
});
