import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { Breadcrumbs, type Crumb } from "./breadcrumbs";
import { ShellPlacement } from "./placement";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// The trail (design system, N-02): above the page from lg, its last crumb the current page, on the
// brand's tint. In the phone's bar, the way back with the parent's name, or the page's title.

const trail: Crumb[] = [
  { label: "Proyectos", href: "/projects" },
  { label: "Customer portal", href: "/projects/p1" },
  { label: "Plan A", href: "/scenarios/s1" },
];
const nav = () => screen.getByRole("navigation", { name: "Ruta de navegación" });

describe("Breadcrumbs above the page", () => {
  it("lists the trail in a named navigation and marks the last crumb as the current page", () => {
    renderWithIntl(
      <Breadcrumbs
        items={[{ label: "Inicio", href: "/" }, { label: "Portal (Acme)" }, { label: "Plan A" }]}
      />,
    );

    const crumbs = within(nav()).getAllByRole("listitem");
    expect(crumbs.map((crumb) => crumb.textContent)).toEqual(["Inicio", "Portal (Acme)", "Plan A"]);
    expect(within(nav()).getByRole("link", { name: "Inicio" })).toHaveAttribute("href", "/");
    expect(within(nav()).getByText("Plan A")).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByText("Portal (Acme)")).not.toHaveAttribute("aria-current");
  });

  it("gives the current page the brand's tint and no link, even with an address", () => {
    renderWithIntl(<Breadcrumbs items={trail} />);

    const current = screen.getByText("Plan A");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("tint-brand", "text-brand-text", "font-semibold");
    expect(current.closest("a")).toBeNull();
  });

  it("stays on one line: a long name is cut with «…», and the trail's root is whole", () => {
    renderWithIntl(<Breadcrumbs items={trail} />);

    expect(screen.getByRole("list")).not.toHaveClass("flex-wrap");
    const [root, parent, current] = screen.getAllByRole("listitem");
    expect(root).toHaveClass("shrink-0");
    expect(parent).toHaveClass("min-w-0");
    expect(screen.getByRole("link", { name: "Customer portal" })).toHaveClass("truncate");
    expect(current).toHaveClass("min-w-0");
    expect(screen.getByText("Plan A")).toHaveClass("truncate");
  });
});

describe("Breadcrumbs in the phone's bar", () => {
  const inBar = (items: Crumb[]) =>
    renderWithIntl(
      <ShellPlacement value="bar">
        <Breadcrumbs items={items} />
      </ShellPlacement>,
    );

  it("are the way back: the parent's name, 44 px high, and nothing else", () => {
    inBar(trail);

    const back = within(nav()).getByRole("link", { name: "Customer portal" });
    expect(back).toHaveAttribute("href", "/projects/p1");
    expect(back).toHaveClass("min-h-11");
    expect(back.querySelector("svg.lucide-chevron-left")).toHaveAttribute("aria-hidden", "true");
    expect(within(back).getByText("Customer portal")).toHaveClass("truncate");
    expect(nav()).toHaveTextContent(/^Customer portal$/);
  });

  it("are the page's title when there is nothing to go back to", () => {
    inBar([{ label: "Proyectos" }]);

    expect(within(nav()).queryByRole("link")).not.toBeInTheDocument();
    const title = within(nav()).getByText("Proyectos");
    expect(title).toHaveAttribute("aria-current", "page");
    expect(title).toHaveClass("truncate");
  });

  it("are the page's title too when the parent has no page", () => {
    inBar([{ label: "Portal" }, { label: "Plan A" }]);

    expect(nav()).toHaveTextContent(/^Plan A$/);
    expect(nav().querySelector("svg")).toBeNull();
  });

  it.each([
    ["way back", trail],
    ["title", [{ label: "Proyectos" }]],
  ])("have no accessibility violations as the %s", async (_, items) => {
    inBar(items);

    await expectNoAxeViolations();
  });
});
