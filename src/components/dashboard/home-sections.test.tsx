import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { stubHistory, stubScreen } from "@/test/navigation";
import { renderWithIntl } from "@/test/render";

import type { HomeFigures } from "@/lib/portfolio/home";

import { HomeSections } from "./home-sections";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/components/ui/use-at-least", async () => {
  const { useWideEditor } = await import("@/test/editor-width");
  return { useAtLeast: useWideEditor };
});

// ADR 0019: Inicio's sections are drawn once. Narrow they are tabs, the open one in the URL; wide
// they are cards, all in view, and no tab's panel.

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

function open({ wide, url = "/home", occupancy = true, money = figures.money }: Options) {
  const history = stubHistory(url);
  const size = stubScreen({ wide });
  renderWithIntl(
    <HomeSections
      figures={{ ...figures, money }}
      inboxName="Te necesita"
      inbox={card("Bandeja", <div id="to-fix">Por corregir</div>)}
      projects={card("Lista")}
      occupancy={occupancy ? card("Carga") : null}
    />,
  );
  return { history, size };
}
type Options = { wide: boolean; url?: string; occupancy?: boolean; money?: HomeFigures["money"] };

const panel = (name: string) => screen.getByRole("region", { name }).parentElement;
const selected = () => screen.getByRole("tab", { selected: true });

beforeEach(() => {
  window.history.replaceState(null, "", "/home");
  // jsdom does not lay out, so it has no scrolling of its own.
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

describe("HomeSections", () => {
  it("narrow, has a tab for each section and opens on what needs the reader", () => {
    open({ wide: false });

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Te necesita",
      "Proyectos 5",
      "Ocupación",
    ]);
    expect(selected()).toHaveTextContent("Te necesita");
    expect(screen.getByRole("tabpanel", { name: "Te necesita" })).toBe(panel("Bandeja"));
    expect(panel("Lista")).toHaveAttribute("data-state", "inactive");
  });

  it("keeps the open tab in the URL, with what else it says", async () => {
    open({ wide: false, url: "/home?access=none" });

    await userEvent.click(screen.getByRole("tab", { name: "Proyectos 5" }));

    expect(panel("Lista")).toHaveAttribute("data-state", "active");
    expect(window.location.search).toBe("?access=none&tab=projects");
  });

  it("opens on the URL's tab, and on the first when it names none it has", () => {
    open({ wide: false, url: "/home?tab=occupancy" });
    expect(selected()).toHaveTextContent("Ocupación");
  });

  it.each(["/home?tab=nothing", "/home?tab=occupancy"])(
    "opens %s on the first tab when there is no such section",
    (url) => {
      open({ wide: false, url, occupancy: false });

      expect(screen.getAllByRole("tab")).toHaveLength(2);
      expect(selected()).toHaveTextContent("Te necesita");
    },
  );

  it("wide, is no tab's panel: each card names itself", () => {
    open({ wide: true });

    expect(screen.queryByRole("tabpanel")).toBeNull();
    for (const name of ["Bandeja", "Lista", "Carga"]) {
      expect(panel(name)).not.toHaveAttribute("aria-labelledby");
      expect(panel(name)).not.toHaveAttribute("tabindex");
    }
  });

  it("keeps the open tab as the page widens and narrows", async () => {
    const { size } = open({ wide: false });
    await userEvent.click(screen.getByRole("tab", { name: "Ocupación" }));

    act(() => size.resize(true));
    expect(within(panel("Bandeja")!).getByRole("link")).toBeInTheDocument();
    act(() => size.resize(false));

    expect(selected()).toHaveTextContent("Ocupación");
  });

  it("narrow, a figure opens its tab without leaving the page, and goes to it", async () => {
    open({ wide: false, url: "/home?access=none" });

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
    open({ wide: false });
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
    open({ wide: false });

    await userEvent.click(screen.getByRole("link", { name: "4 Por decidir" }));

    expect(selected()).toHaveFocus();
    expect(window.location.search).toBe("");
  });

  it("counts what is left to decide in its tab without rate access, as its card did", () => {
    open({ wide: false, money: null });

    expect(selected()).toHaveTextContent("Te necesita 4");
  });

  it("opens the section that holds the focus when the page narrows", async () => {
    const { size } = open({ wide: true });
    const link = screen.getByRole("link", { name: "Algo de Lista" });
    link.focus();

    act(() => size.resize(false));

    expect(selected()).toHaveTextContent("Proyectos");
    expect(link).toHaveFocus();
  });

  it("goes from a tab to its card when the page widens", async () => {
    const { size } = open({ wide: false });
    await userEvent.click(screen.getByRole("tab", { name: "Ocupación" }));

    act(() => size.resize(true));

    expect(screen.getByRole("region", { name: "Carga" })).toHaveFocus();
  });

  it("wide, a figure goes to its card, which Tab does not stop at", async () => {
    open({ wide: true });

    await userEvent.click(screen.getByRole("link", { name: "0 Proyectos bajo objetivo" }));

    const list = screen.getByRole("region", { name: "Lista" });
    expect(list).toHaveFocus();
    expect(window.location.search).toBe("");
    await userEvent.tab();
    expect(list).not.toHaveAttribute("tabindex");
  });

  it.each([
    { from: "its own tab", url: "/home" },
    { from: "another tab", url: "/home?tab=projects" },
  ])("narrow, the figure to fix goes to its group from $from", async ({ url }) => {
    open({ wide: false, url });
    const link = screen.getByRole("link", { name: "3 Por corregir y avisos" });
    expect(link).toHaveAttribute("href", "?tab=inbox#to-fix");

    await userEvent.click(link);

    expect(selected()).toHaveTextContent("Te necesita");
    expect(screen.getByText("Por corregir")).toHaveFocus();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: "start" });
  });

  it("wide, the figure to fix goes to its group, not to the whole card", async () => {
    open({ wide: true });

    await userEvent.click(screen.getByRole("link", { name: "3 Por corregir y avisos" }));

    expect(screen.getByText("Por corregir")).toHaveFocus();
  });

  it("with nothing to fix, its figure goes to the section", async () => {
    open({ wide: false, url: "/home?tab=projects", money: { fixing: 0, underTarget: 0 } });

    await userEvent.click(screen.getByRole("link", { name: "0 Por corregir y avisos" }));

    expect(selected()).toHaveTextContent("Te necesita");
    expect(selected()).toHaveFocus();
  });

  it("leaves a click with a modifier to the browser", async () => {
    open({ wide: false });
    const link = screen.getByRole("link", { name: "4 Por decidir" });
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true });
    // jsdom follows no link: what matters is that nobody stopped it.
    link.dispatchEvent(click);

    expect(click.defaultPrevented).toBe(false);
  });

  it("has no accessibility violations, narrow", async () => {
    open({ wide: false });
    await expectNoAxeViolations();
  });
});
