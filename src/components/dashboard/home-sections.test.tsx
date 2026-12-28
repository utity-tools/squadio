import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { stubHistory } from "@/test/navigation";
import { renderWithIntl } from "@/test/render";

import type { HomeFigures } from "@/lib/portfolio/home";

import { HomeSections } from "./home-sections";

vi.mock("next/navigation", () => import("@/test/navigation"));

// ADR 0019: Inicio's sections are tabs at every width, the open one in the URL.

const senior = { category: { id: "senior", name: "Senior Developer" }, percent: 115 };
const figures: HomeFigures = {
  deciding: 4,
  money: { fixing: 3, underTarget: 0 },
  projects: 5,
  withChosen: 2,
  activePeople: 15,
  busiest: senior,
};

const card = (name: string, part?: ReactNode) => (
  <section aria-label={name}>
    {part}
    <a href="#item">{`Algo de ${name}`}</a>
  </section>
);

function open({ url = "/home", occupancy = true, money = figures.money }: Options = {}) {
  stubHistory(url);
  renderWithIntl(
    <HomeSections
      figures={{ ...figures, money }}
      inboxName="Te necesita"
      inbox={card("Bandeja", <div id="to-fix">Por corregir</div>)}
      projects={card("Lista")}
      occupancy={occupancy ? card("Carga") : null}
    />,
  );
}
type Options = { url?: string; occupancy?: boolean; money?: HomeFigures["money"] };

const panel = (name: string) => screen.getByRole("region", { name }).parentElement;
const selected = () => screen.getByRole("tab", { selected: true });

beforeEach(() => {
  window.history.replaceState(null, "", "/home");
  // jsdom does not lay out, so it has no scrolling of its own.
  Element.prototype.scrollIntoView = vi.fn();
});

describe("HomeSections", () => {
  it("has a tab for each section and opens on what needs the reader", () => {
    open();

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Te necesita",
      "Proyectos 5",
      "Ocupación",
    ]);
    expect(selected()).toHaveTextContent("Te necesita");
    expect(screen.getByRole("tabpanel", { name: "Te necesita" })).toBe(panel("Bandeja"));
    expect(panel("Lista")).toHaveAttribute("data-state", "inactive");
    expect(panel("Carga")).toHaveAttribute("data-state", "inactive");
  });

  it("keeps the open tab in the URL, with what else it says", async () => {
    open({ url: "/home?access=none" });

    await userEvent.click(screen.getByRole("tab", { name: "Proyectos 5" }));

    expect(panel("Lista")).toHaveAttribute("data-state", "active");
    expect(window.location.search).toBe("?access=none&tab=projects");
  });

  it("opens on the URL's tab, and on the first when it names none it has", () => {
    open({ url: "/home?tab=occupancy" });
    expect(selected()).toHaveTextContent("Ocupación");
  });

  it.each(["/home?tab=nothing", "/home?tab=occupancy"])(
    "opens %s on the first tab when there is no such section",
    (url) => {
      open({ url, occupancy: false });

      expect(screen.getAllByRole("tab")).toHaveLength(2);
      expect(selected()).toHaveTextContent("Te necesita");
    },
  );

  it("a figure opens its tab without leaving the page, and goes to it", async () => {
    open({ url: "/home?access=none" });

    const link = screen.getByRole("link", {
      name: /^115\s% Ocupación máx\. hoy, Senior Developer$/,
    });
    // Without a script, or in a new tab, the link leads there too.
    expect(link).toHaveAttribute("href", "?access=none&tab=occupancy");
    await userEvent.click(link);

    expect(selected()).toHaveTextContent("Ocupación");
    expect(selected()).toHaveFocus();
    expect(window.location.search).toBe("?access=none&tab=occupancy");
  });

  it("chooses no tab the arrows only pass over", async () => {
    open();
    const entries = window.history.length;
    await userEvent.click(screen.getByRole("tab", { name: "Te necesita" }));

    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Ocupación" })).toHaveFocus();
    expect(selected()).toHaveTextContent("Te necesita");
    await userEvent.keyboard("{Enter}");

    expect(selected()).toHaveTextContent("Ocupación");
    expect(window.history.length).toBe(entries + 1);
  });

  it("adds nothing to Back when a figure's tab is open already", async () => {
    open();

    await userEvent.click(screen.getByRole("link", { name: "4 Por decidir" }));

    expect(selected()).toHaveFocus();
    expect(window.location.search).toBe("");
  });

  it("counts what is left to decide in its tab without rate access, as its card did", () => {
    open({ money: null });

    expect(selected()).toHaveTextContent("Te necesita 4");
  });

  it.each([
    { from: "its own tab", url: "/home" },
    { from: "another tab", url: "/home?tab=projects" },
  ])("the figure to fix goes to its group from $from", async ({ url }) => {
    open({ url });
    const link = screen.getByRole("link", { name: "3 Por corregir y avisos" });
    expect(link).toHaveAttribute("href", "?tab=inbox#to-fix");

    await userEvent.click(link);

    expect(selected()).toHaveTextContent("Te necesita");
    expect(screen.getByText("Por corregir")).toHaveFocus();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: "start" });
  });

  it("with nothing to fix, its figure goes to the section", async () => {
    open({ url: "/home?tab=projects", money: { fixing: 0, underTarget: 0 } });

    await userEvent.click(screen.getByRole("link", { name: "0 Por corregir y avisos" }));

    expect(selected()).toHaveTextContent("Te necesita");
    expect(selected()).toHaveFocus();
  });

  it("leaves a click with a modifier to the browser", async () => {
    open();
    const link = screen.getByRole("link", { name: "4 Por decidir" });
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true });
    // jsdom follows no link: what matters is that nobody stopped it.
    link.dispatchEvent(click);

    expect(click.defaultPrevented).toBe(false);
  });

  it("has no accessibility violations", async () => {
    open();
    await expectNoAxeViolations();
  });
});
