import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ProjectActivity as Activity } from "@/db/load-project-activity";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { ProjectActivity } from "./project-activity";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// docs/domain.md, "The project page": what happened on the project, from what is stored. Synthetic
// names only.

const at = new Date("2026-10-28T12:00:00Z");
const planA = { id: "a", name: "Plan A" };

const revision = (
  id: string,
  overrides: Partial<Extract<Activity["events"][number], { kind: "revision" }>["revision"]> = {},
): Activity["events"][number] => ({
  kind: "revision",
  at,
  revision: {
    id,
    number: 2,
    madeAt: at,
    reason: "saved",
    author: "Ada Synthetic",
    chosen: false,
    scenario: planA,
    ...overrides,
  },
});
const origin: Activity["events"][number] = {
  kind: "origin",
  at,
  origin: {
    scenario: { id: "b", name: "Plan A (alternativa)" },
    author: null,
    derivedAt: at,
    revision: null,
  },
};

const render = (
  events: Activity["events"],
  props: Partial<Parameters<typeof ProjectActivity>[0]> = {},
) =>
  renderWithIntl(
    <ProjectActivity activity={{ events, more: false }} anonymous="visitor" {...props} />,
  );

const items = () =>
  within(screen.getByRole("list", { name: "Actividad" })).getAllByRole("listitem");

describe("ProjectActivity", () => {
  it("says who did what on which scenario, in the order given", () => {
    render([
      origin,
      revision("r1", { reason: "chosen", number: 3 }),
      revision("r2", { reason: "shared" }),
      revision("r3"),
      revision("r4", { reason: "migrated", author: null, number: 1 }),
    ]);

    expect(items().map((item) => item.querySelector("p")?.textContent)).toEqual([
      "visitante propuso la alternativa Plan A (alternativa)",
      "Ada Synthetic eligió Plan A con la revisión 3",
      "Ada Synthetic compartió la revisión 2 de Plan A",
      "Ada Synthetic guardó la revisión 2 de Plan A",
      "La revisión 1 de Plan A llegó de una versión anterior de Squadio",
    ]);
    expect(items()[0]?.querySelector("time")).toHaveAttribute("datetime", at.toISOString());
  });

  it("marks the revision chosen now", () => {
    render([revision("r1", { chosen: true }), revision("r2")]);

    expect(within(items()[0]!).getByText("Elegida")).toHaveAttribute("data-tone", "chosen");
    expect(within(items()[1]!).queryByText("Elegida")).toBeNull();
  });

  it("leads to the revision and the scenario, keeping the page's query", () => {
    render([revision("r1"), origin], { query: "?access=none" });

    expect(
      screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["revisión 2", "/revisions/r1?access=none"],
      ["Plan A", "/scenarios/a?access=none"],
      ["Plan A (alternativa)", "/scenarios/b?access=none"],
    ]);
  });

  it("calls a member whose account is gone by that", () => {
    render([revision("r1", { author: null })], { anonymous: "formerMember" });

    expect(items()[0]).toHaveTextContent("antiguo miembro guardó");
  });

  it("says where the rest is only when there is more", () => {
    const { unmount } = render([revision("r1")]);
    expect(screen.queryByText(/historial completo/)).toBeNull();
    unmount();

    render([revision("r1")], { activity: { events: [revision("r1")], more: true } });
    expect(screen.getByText("El historial completo está en cada escenario.")).toBeInTheDocument();
  });

  it("is a card with a head, its timeline in the body (I-07)", () => {
    render([revision("r1")]);

    const card = screen.getByRole("region", { name: "Actividad" });
    expect(card).toHaveAttribute("data-slot", "card-panel");
    expect(within(card).getByRole("heading", { level: 2, name: "Actividad" })).toBeInTheDocument();
    expect(within(card).getByRole("list", { name: "Actividad" })).toBeInTheDocument();
  });

  it("says nothing happened yet", () => {
    render([]);

    expect(screen.getByText("Todavía no hay actividad")).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("speaks English and has no accessibility violations", async () => {
    renderWithIntl(
      <ProjectActivity
        activity={{ events: [revision("r1"), origin], more: true }}
        anonymous="visitor"
      />,
      { locale: "en" },
    );

    expect(screen.getByRole("list", { name: "Activity" })).toHaveTextContent(
      "Ada Synthetic saved revision 2 of Plan A",
    );
    await expectNoAxeViolations();
  });
});
