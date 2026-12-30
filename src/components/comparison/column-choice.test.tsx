import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { type Comparison, compareScenarios } from "@/lib/comparison/compare";
import {
  PLAN_A,
  PLAN_B,
  compared,
  guidePlans,
  planView,
  withoutRateAccess,
} from "@/lib/comparison/comparison.fixtures";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import es from "../../../messages/es.json";

import { type ColumnChoiceActions, ColumnChoiceProvider } from "./column-choice";
import { ComparisonView } from "./comparison-view";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// docs/domain.md, "Choosing a scenario", ADR 0017 (2026-12-03, choosing from the comparison) and
// the design system's s-01 and D-03: each column that can be chosen offers «Elegir» in its ⋯, confirmed
// with the dialog the scenario's page uses, which faces the project's chosen revision, which
// leaves, with the column, which enters.

const plain = (element: Element | null | undefined) =>
  element?.textContent?.replace(/\s/g, " ") ?? "";

const table = () => screen.getByRole("table", { name: "Comparación" });

/** A scenario's head, the baseline's first. */
const head = (index: number) => within(table()).getAllByRole("columnheader")[index + 1];

const LEAVING = {
  scenario: { id: "A", name: "Plan A" },
  number: 1,
  netMarginCents: 7_000_000,
  netMarginBasisPoints: 3500,
  status: "green" as const,
};

function actions(overrides: Partial<ColumnChoiceActions> = {}): ColumnChoiceActions {
  return {
    preview: vi.fn(async () => ({ ok: true as const, leaving: LEAVING })),
    send: vi.fn(async () => ({ ok: true as const })),
    ...overrides,
  };
}

/** Renders the view as the page does; `null` where the page offers no choice. */
function renderView(comparison: Comparison, offered: ColumnChoiceActions | null = actions()) {
  const choice = offered ?? actions();
  // A wrapper, so the page loading again keeps next-intl around the view.
  const view = render(<ComparisonView comparison={comparison} choice={offered ?? undefined} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale="es" messages={es} timeZone="Europe/Madrid">
        {/* As the projects' layout holds it, above the page. */}
        <ColumnChoiceProvider>{children}</ColumnChoiceProvider>
      </NextIntlClientProvider>
    ),
  });
  return { ...view, choice, user: userEvent.setup() };
}

/** A column's ⋯. */
const actionsOf = (index: number) =>
  within(head(index) as HTMLElement).getByRole("button", { name: /^Acciones de/ });

/** Opens a column's ⋯ and names its items. */
async function itemsOf(user: ReturnType<typeof userEvent.setup>, index: number) {
  await user.click(actionsOf(index));
  const names = screen.getAllByRole("menuitem").map(plain);
  await user.keyboard("{Escape}");
  return names;
}

/** «Elegir» in a column's ⋯, which opens the dialog. */
async function askToChoose(user: ReturnType<typeof userEvent.setup>, index: number) {
  await user.click(actionsOf(index));
  await user.click(screen.getByRole("menuitem", { name: /^Elegir/ }));
}

describe("ComparisonView: choosing a column", () => {
  it("offers «Elegir» and «Abrir» in the ⋯ of each column that is not chosen", async () => {
    const { user } = renderView(compareScenarios(guidePlans()));

    // Plan A is the chosen one: it only opens.
    expect(await itemsOf(user, 0)).toEqual(["Abrir Plan A"]);
    expect(await itemsOf(user, 1)).toEqual(["Elegir Plan B", "Abrir Plan B"]);
    expect(await itemsOf(user, 2)).toEqual(["Elegir Plan C", "Abrir Plan C"]);
    expect(actionsOf(1)).toHaveAccessibleName("Acciones de Plan B");
    await user.click(actionsOf(1));
    // The head may cut a long name: the menu shows it whole, before choosing.
    expect(
      within(screen.getByRole("menu")).getByText("Plan B", { ignore: ".sr-only" }),
    ).toBeVisible();
    await expectNoAxeViolations();
  });

  it("offers no choice where the page does not, or without rate access", async () => {
    const { unmount, user } = renderView(compareScenarios(guidePlans()), null);
    expect(await itemsOf(user, 1)).toEqual(["Abrir Plan B"]);
    unmount();

    const without = renderView(
      compareScenarios(
        guidePlans().map(({ id, revision, version, view }) =>
          compared(id, withoutRateAccess(view), revision, version),
        ),
      ),
    );
    expect(await itemsOf(without.user, 1)).toEqual(["Abrir Plan B"]);
  });

  it("gives the focus back to the ⋯ when the dialog closes without choosing", async () => {
    const { user } = renderView(compareScenarios(guidePlans()));
    await askToChoose(user, 1);

    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(actionsOf(1)).toHaveFocus();
  });

  it("faces the chosen revision with the column and chooses it on the version it shows", async () => {
    const { choice, user } = renderView(compareScenarios(guidePlans()));
    await askToChoose(user, 1);

    const dialog = screen.getByRole("dialog", { name: "¿Elegir «Plan B» para Customer portal?" });
    expect(choice.preview).toHaveBeenCalledWith({ scenarioId: "B" });
    const side = (label: string) => plain(within(dialog).getByText(label).parentElement);
    expect(side("Deja de ser la elegida")).toBe(
      "Deja de ser la elegidaPlan A · revisión 170.000 € · 35 %En objetivo",
    );
    // The column's own net margin enters, as its head reads it.
    expect(side("Pasa a ser la elegida")).toMatch(/^Pasa a ser la elegidaPlan B.*€ · .*%/);
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(3);
    await expectNoAxeViolations();

    await user.click(within(dialog).getByRole("button", { name: "Elegir escenario" }));
    expect(choice.send).toHaveBeenCalledWith({ scenarioId: "B", baseVersion: 4, chosen: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says a refusal inside the dialog, which stays open", async () => {
    const { user } = renderView(
      compareScenarios(guidePlans()),
      actions({ send: vi.fn(async () => ({ ok: false as const, reason: "conflict" })) }),
    );
    await askToChoose(user, 1);
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Elegir escenario" }));

    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "No se ha podido elegirEl escenario ha cambiado en otra pestaña. Recarga la página.",
    );
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it("says why a team with a category without a rate cannot be chosen, with no verb", async () => {
    const { user } = renderView(compareScenarios(guidePlans({ unrated: ["junior"] })));
    await askToChoose(user, 1);

    const dialog = screen.getByRole("dialog", { name: "No se puede elegir «Plan B»" });
    expect(dialog).toHaveAccessibleDescription(
      "Falta el coste de Junior Developer, así que su coste de personal no se puede calcular.",
    );
    expect(within(dialog).queryByRole("button", { name: "Elegir escenario" })).toBeNull();
  });

  it("cannot choose a team of no one, and says when it can", async () => {
    const empty = compareScenarios([
      compared("A", planView("Plan A", PLAN_A)),
      compared("E", planView("Empty", [])),
    ]);
    const { choice, user } = renderView(empty);

    await user.click(actionsOf(1));
    const item = screen.getByRole("menuitem", { name: "Elegir Empty" });
    expect(item).toHaveAttribute("aria-disabled", "true");
    expect(item).toHaveAccessibleDescription("Se podrá elegir cuando haya alguien en el equipo.");
    await user.click(item);
    // The menu stays, with its reason.
    expect(item).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(choice.preview).not.toHaveBeenCalled();
  });

  it("moves the focus to the column's head once the page shows it chosen, and says so", async () => {
    const before = compareScenarios([
      compared("A", planView("Plan A", PLAN_A)),
      compared("B", planView("Plan B", PLAN_B)),
    ]);
    const { choice, rerender, user } = renderView(before);
    await askToChoose(user, 1);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Elegir escenario" }),
    );

    // The page loads again: the chosen column leads the comparison.
    const after = compareScenarios([
      compared("A", planView("Plan A", PLAN_A, { otherChosen: "Plan B" }), null, 1),
      compared("B", planView("Plan B", PLAN_B, { chosen: true }), 1, 2),
    ]);
    await act(async () => rerender(<ComparisonView comparison={after} choice={choice} />));

    expect(plain(head(0))).toMatch(/^Referencia.*Plan B.*Elegido/);
    expect(head(0)).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Se ha elegido «Plan B».");
  });

  it("moves the focus to the copy's column after a visitor's first choice", async () => {
    const { choice, rerender, user } = renderView(
      compareScenarios(guidePlans()),
      actions({ send: vi.fn(async () => ({ ok: true as const, renamed: { B: "copy-B" } })) }),
    );
    await askToChoose(user, 1);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Elegir escenario" }),
    );

    const copy = compareScenarios([
      compared("copy-A", planView("Plan A", PLAN_A, { otherChosen: "Plan B" })),
      compared("copy-B", planView("Plan B", PLAN_B, { chosen: true }), 1, 2),
    ]);
    // The copy's comparison is a page of its own: the view mounts again under the layout.
    await act(async () =>
      rerender(<ComparisonView key="copy" comparison={copy} choice={choice} />),
    );

    expect(head(0)).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Se ha elegido «Plan B».");
  });

  it("tells of a choice once: the page loading again later says nothing", async () => {
    const { choice, rerender, user } = renderView(
      compareScenarios([
        compared("A", planView("Plan A", PLAN_A)),
        compared("B", planView("Plan B", PLAN_B)),
      ]),
    );
    await askToChoose(user, 1);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Elegir escenario" }),
    );
    const after = () =>
      compareScenarios([
        compared("A", planView("Plan A", PLAN_A, { otherChosen: "Plan B" }), null, 1),
        compared("B", planView("Plan B", PLAN_B, { chosen: true }), 1, 2),
      ]);
    await act(async () => rerender(<ComparisonView comparison={after()} choice={choice} />));
    expect(head(0)).toHaveFocus();

    await user.tab();
    await act(async () =>
      rerender(<ComparisonView key="later" comparison={after()} choice={choice} />),
    );

    expect(head(0)).not.toHaveFocus();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("says it once when the page shows the choice before the answer arrives", async () => {
    let answer: (value: { ok: true }) => void = () => {};
    const { choice, rerender, user } = renderView(
      compareScenarios([
        compared("A", planView("Plan A", PLAN_A)),
        compared("B", planView("Plan B", PLAN_B)),
      ]),
      actions({ send: vi.fn(() => new Promise<{ ok: true }>((resolve) => (answer = resolve))) }),
    );
    await askToChoose(user, 1);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Elegir escenario" }),
    );

    // The action refreshes the page, which shows the choice before its answer arrives.
    const after = compareScenarios([
      compared("A", planView("Plan A", PLAN_A, { otherChosen: "Plan B" }), null, 1),
      compared("B", planView("Plan B", PLAN_B, { chosen: true }), 1, 2),
    ]);
    await act(async () => rerender(<ComparisonView comparison={after} choice={choice} />));
    // The dialog goes with the column's «Elegir», and gives the focus back a moment later: not to
    // the ⋯, which stays.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(head(0)).toHaveFocus();
    await user.tab();

    await act(async () => answer({ ok: true }));

    expect(head(0)).not.toHaveFocus();
  });

  it("tells nothing of a choice the page took too long to show", async () => {
    const { choice, rerender, user } = renderView(
      compareScenarios([
        compared("A", planView("Plan A", PLAN_A)),
        compared("B", planView("Plan B", PLAN_B)),
      ]),
    );
    await askToChoose(user, 1);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Elegir escenario" }),
    );

    const later = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 60_000);
    const after = compareScenarios([
      compared("A", planView("Plan A", PLAN_A, { otherChosen: "Plan B" })),
      compared("B", planView("Plan B", PLAN_B, { chosen: true }), 1, 2),
    ]);
    await act(async () => rerender(<ComparisonView comparison={after} choice={choice} />));
    later.mockRestore();

    expect(head(0)).not.toHaveFocus();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("forgets a refused choice, even if the column is chosen elsewhere", async () => {
    const { choice, rerender, user } = renderView(
      compareScenarios([
        compared("A", planView("Plan A", PLAN_A)),
        compared("B", planView("Plan B", PLAN_B)),
      ]),
      actions({ send: vi.fn(async () => ({ ok: false as const, reason: "conflict" })) }),
    );
    await askToChoose(user, 1);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Elegir escenario" }),
    );
    await user.keyboard("{Escape}");

    const elsewhere = compareScenarios([
      compared("A", planView("Plan A", PLAN_A, { otherChosen: "Plan B" }), null, 1),
      compared("B", planView("Plan B", PLAN_B, { chosen: true }), 1, 2),
    ]);
    await act(async () => rerender(<ComparisonView comparison={elsewhere} choice={choice} />));

    expect(head(0)).not.toHaveFocus();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("speaks English under /en", async () => {
    renderWithIntl(
      <ComparisonView comparison={compareScenarios(guidePlans())} choice={actions()} />,
      { locale: "en" },
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Actions for Plan B" }));
    await user.click(screen.getByRole("menuitem", { name: "Choose Plan B" }));
    expect(
      screen.getByRole("dialog", { name: "Choose “Plan B” for Customer portal?" }),
    ).toBeVisible();
  });
});

describe("ComparisonView: the scenario picked to face the baseline", () => {
  it("keeps the scenario picked, not its place, and moves on when it is the baseline", async () => {
    const plans = guidePlans();
    const [a, b, c] = plans.map(({ id, version, view }) =>
      compared(id, { ...view, scenario: { ...view.scenario, chosen: false } }, null, version),
    );
    const { rerender, user } = renderView(compareScenarios([a!, b!, c!]));
    await user.click(screen.getByRole("radio", { name: "Plan C" }));

    rerender(<ComparisonView comparison={compareScenarios([b!, c!, a!])} />);
    expect(screen.getByRole("radio", { name: "Plan C" })).toBeChecked();

    rerender(<ComparisonView comparison={compareScenarios([c!, a!, b!])} />);
    expect(screen.getByRole("radio", { name: "Plan A" })).toBeChecked();
  });
});
