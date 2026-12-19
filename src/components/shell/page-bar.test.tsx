import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import type { Crumb } from "./breadcrumbs";
import { PageBar } from "./page-bar";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// The page bar (ADR 0019, rule 5): one bar that names the page, laid out by its own width. With
// room, the whole trail above the title; without, «‹» back to the parent beside it. jsdom lays
// nothing out, so the widths are the E2E's (shell.spec.ts); here, what is in the bar and the
// classes that place it.

const trail: Crumb[] = [
  { label: "Proyectos", href: "/projects" },
  { label: "Customer portal", href: "/projects/p1" },
  { label: "Comparar escenarios" },
];
const nav = () => screen.getByRole("navigation", { name: "Ruta de navegación" });

describe("PageBar", () => {
  it("titles the page with its h1, a subtitle and its actions", () => {
    renderWithIntl(
      <PageBar
        crumbs={trail}
        title="Comparar escenarios"
        subtitle="Customer portal"
        actions={<button type="button">Editar</button>}
      />,
    );

    const title = screen.getByRole("heading", { level: 1, name: "Comparar escenarios" });
    expect(title).toHaveClass("wrap-anywhere");
    expect(screen.getByText("Customer portal", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar" })).toBeInTheDocument();
  });

  it("lists the whole trail, the last crumb the current page", () => {
    renderWithIntl(<PageBar crumbs={trail} title="Comparar escenarios" />);

    const crumbs = within(nav()).getAllByRole("listitem");
    expect(crumbs.map((crumb) => crumb.textContent)).toEqual([
      "Proyectos",
      "Customer portal",
      "Comparar escenarios",
    ]);
    expect(within(nav()).getByText("Comparar escenarios")).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("link", { name: "Proyectos" })).toHaveAttribute(
      "href",
      "/projects",
    );
  });

  it("lays itself out by its own width, from the phone's way back up", () => {
    renderWithIntl(<PageBar crumbs={trail} title="Comparar escenarios" />);

    const [root, parent, current] = within(nav()).getAllByRole("listitem");
    // Narrow, the trail is the way back: the parent alone, a chevron.
    expect(parent).toHaveClass("flex");
    expect(root).toHaveClass("hidden", "@xl:flex");
    expect(current).toHaveClass("hidden", "@xl:flex");
    const back = within(nav()).getByRole("link", { name: "Customer portal" });
    expect(back).toHaveAttribute("href", "/projects/p1");
    expect(back.querySelector("svg.lucide-chevron-left")).toHaveAttribute("aria-hidden", "true");
    expect(within(back).getByText("Customer portal").parentElement).toHaveClass(
      "sr-only",
      "@xl:not-sr-only",
    );
    expect(within(back).getByText("Customer portal")).toHaveClass("truncate");
    // 44 px under a finger, whatever the width.
    expect(back).toHaveClass("pointer-coarse:size-11", "@xl:pointer-coarse:min-h-11");
  });

  it("has no way back on a phone when the parent has no page", () => {
    renderWithIntl(<PageBar crumbs={[{ label: "Portal" }, { label: "Plan A" }]} title="Plan A" />);

    expect(within(nav()).queryByRole("link")).not.toBeInTheDocument();
    // No empty landmark on a phone: the trail goes whole, and the title takes its place.
    expect(nav()).toHaveClass("hidden", "@xl:block");
    for (const crumb of within(nav()).getAllByRole("listitem")) {
      expect(crumb).toHaveClass("hidden", "@xl:flex");
    }
  });

  it("has no trail when the page is a section's own, with nothing to go back to", () => {
    renderWithIntl(<PageBar crumbs={[{ label: "Proyectos" }]} title="Proyectos" />);

    expect(
      screen.queryByRole("navigation", { name: "Ruta de navegación" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Proyectos" })).toBeInTheDocument();
  });

  it("puts under the title the actions that would leave it too little room", () => {
    renderWithIntl(
      <PageBar
        crumbs={[{ label: "Personas" }]}
        title="Personas"
        actions={<button type="button">Importar</button>}
      />,
    );

    const actions = screen.getByRole("button", { name: "Importar" }).parentElement!;
    expect(actions.parentElement).toHaveClass("flex-wrap");
    expect(actions.previousElementSibling).toHaveClass("flex-[1_1_10rem]");
  });

  it("says where the page's thing stands beside its name, and its saving before the actions", () => {
    renderWithIntl(
      <PageBar
        dense
        titleId="plan"
        crumbs={trail}
        title="Plan A"
        mark={<span>Borrador</span>}
        status={<p>Guardado</p>}
        actions={<button type="button">Deshacer</button>}
      />,
    );

    const title = screen.getByRole("heading", { level: 1, name: "Plan A" });
    // Always in this order (E-01): the name, its mark, its saving, then the actions.
    const order = [
      title,
      screen.getByText("Borrador"),
      screen.getByText("Guardado"),
      screen.getByRole("button", { name: "Deshacer" }),
    ];
    for (const [at, element] of order.slice(1).entries()) {
      expect(
        order[at]!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    // The mark is not part of the name, which can take the focus from a script.
    expect(title).toHaveAttribute("id", "plan");
    expect(title).toHaveAttribute("tabindex", "-1");
  });

  it("has no accessibility violations", async () => {
    renderWithIntl(
      <main>
        <PageBar
          crumbs={trail}
          title="Comparar escenarios"
          subtitle="Customer portal"
          actions={<button type="button">Editar</button>}
        />
      </main>,
    );

    await expectNoAxeViolations();
  });
});
