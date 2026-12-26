import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { stubHistory, stubScreen } from "@/test/navigation";
import { renderWithIntl } from "@/test/render";

import { HomeSections } from "./home-sections";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/components/ui/use-at-least", async () => {
  const { useWideEditor } = await import("@/test/editor-width");
  return { useAtLeast: useWideEditor };
});

// ADR 0019: Inicio's sections are drawn once. Narrow they are tabs, the open one in the URL; wide
// they are cards, all in view, and no tab's panel.

const card = (name: string) => (
  <section aria-label={name}>
    <a href="#item">{`Algo de ${name}`}</a>
  </section>
);

function open({ wide, url = "/home", occupancy = true }: Options) {
  const history = stubHistory(url);
  const size = stubScreen({ wide });
  renderWithIntl(
    <HomeSections
      inboxName="Te necesita"
      projectCount={5}
      inbox={card("Bandeja")}
      projects={card("Lista")}
      occupancy={occupancy ? card("Carga") : null}
    />,
  );
  return { history, size };
}
type Options = { wide: boolean; url?: string; occupancy?: boolean };

const panel = (name: string) => screen.getByRole("region", { name }).parentElement;
const selected = () => screen.getByRole("tab", { selected: true });

beforeEach(() => window.history.replaceState(null, "", "/home"));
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

  it("has no accessibility violations, narrow", async () => {
    open({ wide: false });
    await expectNoAxeViolations();
  });
});
