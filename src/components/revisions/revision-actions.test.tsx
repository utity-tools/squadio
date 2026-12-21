import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { RevisionActions } from "./revision-actions";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: (props: ComponentProps<"a">) => <a {...props} />,
}));

// ADR 0019, rule 4: a revision's secondary actions are in its ⋯ menu at every width, as the
// scenario's are. What «Proponer alternativa» does is in propose-alternative.test.tsx.

const proposal: ComponentProps<typeof RevisionActions>["proposal"] = {
  revisionId: "6d656d6f-0000-4000-8000-000000000501",
  send: async () => ({ ok: false, reason: "failed" }),
  source: { scenarioName: "Plan A", number: 2 },
  name: "Plan A (alternativa)",
  waits: false,
};

const openMenu = async (name: string) => {
  await userEvent.click(screen.getByRole("button", { name }));
  return screen.getByRole("menu", { name });
};

describe("RevisionActions", () => {
  it("offers both actions by name, the scenario's as a link", async () => {
    renderWithIntl(
      <RevisionActions number={2} scenarioHref="/scenarios/a?access=none" proposal={proposal} />,
    );
    const menu = await openMenu("Acciones de la revisión 2");

    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Abrir el escenario",
      "Proponer alternativa",
    ]);
    expect(items[0]).toHaveAttribute("href", "/scenarios/a?access=none");
    await expectNoAxeViolations();
  });

  it("offers no alternative to who cannot propose one", async () => {
    renderWithIntl(<RevisionActions number={1} scenarioHref="/scenarios/a" />, { locale: "en" });
    const menu = await openMenu("Actions for revision 1");
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(1);
    expect(within(menu).getByRole("menuitem", { name: "Open the scenario" })).toBeVisible();
  });
});
