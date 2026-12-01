import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { PortfolioProject } from "@/lib/portfolio/portfolio";
import { categories, missing, project, scenario } from "@/lib/portfolio/portfolio.fixtures";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { ProjectScenarios, type ProjectScenariosProps } from "./project-scenarios";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// docs/domain.md, "The project page": the scenario that speaks for the project in a card, the others
// hanging from it as branches. Synthetic names and figures.

const planA = { ...scenario("a", { chosen: true }), name: "Plan A" };
const alternative = {
  ...scenario("b", { derivedFromRevisionId: "z-revision" }),
  name: "Plan B",
  people: 2,
  openRoles: 0,
  money: missing(["data"]),
};
const vacancies = { ...scenario("c"), name: "Vacantes", people: 0, openRoles: 2 };
const draft = { ...scenario("d"), name: "Draft", people: 0, openRoles: 0, effectiveHours: 0 };
const portal = project("p1", [planA, alternative, vacancies, draft]);
const withoutMoney = (of: PortfolioProject): PortfolioProject => ({
  ...of,
  price: null,
  scenarios: of.scenarios.map((each) => ({ ...each, money: null })),
});

const derivedAt = new Date("2026-10-28T12:00:00Z");
const running = { id: "a-revision", number: 3, madeAt: derivedAt };
const origins = new Map([
  [
    "b",
    {
      revision: { id: "z-revision", number: 1, scenarioName: "Plan Z" },
      author: null,
      derivedAt,
    },
  ],
]);
const nothing = { running: null, origins: new Map() };
const compare = { action: "/projects/p1/compare" };

const render = (props: Partial<ProjectScenariosProps> = {}, options?: { locale: "en" }) =>
  renderWithIntl(
    <ProjectScenarios
      project={portal}
      categories={categories}
      rateAccess
      activity={{ running, origins }}
      {...props}
    />,
    options,
  );

const card = (name = "Plan A") => screen.getByRole("region", { name });
const branches = () => screen.getByRole("list");
const branch = (name: string) =>
  within(branches()).getByRole("link", { name }).closest("li") as HTMLElement;
const plain = (element: Element) => element.textContent?.replace(/[\u00a0\u202f]/g, " ") ?? "";

describe("ProjectScenarios", () => {
  it("shows the chosen scenario with its state, revision, team, hours and margin", () => {
    render();

    expect(within(card()).getByText("En marcha")).toBeInTheDocument();
    expect(within(card()).getByRole("heading", { level: 2, name: "Plan A" })).toBeInTheDocument();
    expect(within(card()).getByText("Elegido")).toHaveAttribute("data-tone", "chosen");
    expect(within(card()).getByRole("link", { name: "Revisión 3 · 28 oct 2026" })).toHaveAttribute(
      "href",
      "/revisions/a-revision",
    );
    expect(plain(card())).toContain("2 personas · 1 vacante");
    expect(plain(card())).toContain("1983,27 h efectivas");
    expect(plain(card())).toContain("63.356 € · 31,7 %");
    expect(within(card()).getByText("En objetivo")).toBeInTheDocument();
    expect(within(card()).getByRole("link", { name: "Abrir el escenario" })).toHaveAttribute(
      "href",
      "/scenarios/a",
    );
  });

  it("hangs the others from it, each with its state, team, hours and margin", () => {
    render();

    expect(screen.getByRole("heading", { level: 2, name: "3 escenarios más" })).toBeInTheDocument();
    expect(within(branches()).getAllByRole("listitem")).toHaveLength(3);
    expect(within(branch("Plan B")).getByText("Alternativa")).toHaveAttribute(
      "data-tone",
      "alternative",
    );
    expect(plain(branch("Plan B"))).toContain("2 personas");
    expect(plain(branch("Plan B"))).not.toContain("vacante");
    expect(plain(branch("Plan B"))).toContain("Pendiente");
    expect(plain(branch("Plan B"))).toContain("Falta el coste de Data Engineer");
    expect(within(branch("Vacantes")).getByText("Borrador")).toHaveAttribute("data-tone", "draft");
    expect(plain(branch("Vacantes"))).toContain("2 vacantes");
    expect(plain(branch("Draft"))).toContain("Sin equipo");
  });

  it("says which scenario and revision an alternative came from, or that it was deleted", () => {
    const { unmount } = render();
    expect(
      within(branch("Plan B")).getByRole("link", { name: "Plan Z · revisión 1" }),
    ).toHaveAttribute("href", "/revisions/z-revision");
    unmount();

    render({
      activity: { running, origins: new Map([["b", { revision: null, author: null, derivedAt }]]) },
    });
    expect(branch("Plan B")).toHaveTextContent("de una revisión ya eliminada");
    expect(within(branch("Plan B")).getByText("Alternativa")).toBeInTheDocument();
  });

  it("with none chosen, says how many wait and hangs them all", () => {
    render({ project: project("p1", [vacancies, draft]), activity: nothing });

    expect(
      screen.getByRole("heading", { level: 2, name: "Ningún escenario en marcha" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Hay 2 escenarios: compáralos y elige uno.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "2 escenarios" })).toBeInTheDocument();
    expect(within(branches()).getAllByRole("listitem")).toHaveLength(2);
  });

  it("shows the only scenario once, in the card, and nothing to compare", () => {
    render({ project: project("p1", [vacancies]), activity: nothing, compare, duplicate: vi.fn() });

    expect(within(card("Vacantes")).getByText("Único escenario, sin elegir")).toBeInTheDocument();
    expect(within(card("Vacantes")).getByText("Borrador")).toBeInTheDocument();
    expect(screen.getAllByText("Vacantes")).toHaveLength(1);
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Comparar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Duplicar Vacantes" })).toBeInTheDocument();
  });

  it("keeps the action with branches, alone, with none chosen and without scenarios", () => {
    for (const scenarios of [[planA, draft], [planA], [vacancies, draft], []]) {
      const { unmount } = render({
        project: project("p1", scenarios),
        action: <button>Crear escenario</button>,
      });
      expect(screen.getByRole("button", { name: "Crear escenario" })).toBeInTheDocument();
      unmount();
    }
  });

  it("says a project has no scenarios yet, offering nothing to create", () => {
    render({ project: project("p1", []), activity: nothing });

    expect(
      screen.getByRole("heading", { level: 3, name: "Este proyecto aún no tiene escenarios" }),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-scene="scenarios"]')).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows no money without rate access, and the rest the same", () => {
    render({ project: withoutMoney(portal), rateAccess: false, duplicate: vi.fn() });

    expect(plain(document.body)).not.toMatch(/€|%|Margen|Pendiente|Falta/);
    expect(plain(card())).toContain("2 personas · 1 vacante");
    expect(branch("Plan B")).toHaveTextContent("de Plan Z · revisión 1");
  });

  it("keeps the page's query on every link", () => {
    render({ query: "?access=none" });

    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).toHaveLength(6);
    for (const href of hrefs) expect(href).toMatch(/\?access=none$/);
  });

  it("offers «Duplicar» on every scenario with rate access, the chosen one included", async () => {
    const send = vi.fn(async () => ({ ok: false as const, reason: "failed" }));
    render({ duplicate: send });

    await userEvent
      .setup()
      .click(within(branch("Plan B")).getByRole("button", { name: "Duplicar Plan B" }));
    expect(send).toHaveBeenCalledWith({ scenarioId: "b", locale: "es" });
    expect(within(branch("Plan B")).getByRole("alert")).toBeInTheDocument();
    expect(within(card()).getByRole("button", { name: "Duplicar Plan A" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Duplicar / })).toHaveLength(4);
    await expectNoAxeViolations();
  });

  it("offers no «Duplicar» without rate access: extra costs are restricted money", () => {
    render({ rateAccess: false, duplicate: vi.fn() });

    expect(screen.queryByRole("button", { name: /Duplicar/ })).toBeNull();
  });

  it("speaks English under /en", () => {
    render({}, { locale: "en" });

    expect(card()).toHaveTextContent("2 people · 1 open role");
    expect(screen.getByRole("heading", { name: "3 more scenarios" })).toBeInTheDocument();
  });

  it("has no accessibility violations, with or without rate access", async () => {
    const { unmount } = render({ compare });
    await expectNoAxeViolations();
    unmount();

    render({ project: withoutMoney(portal), rateAccess: false });
    await expectNoAxeViolations();
  });

  describe("picking scenarios to compare", () => {
    it("ticks the card and the branches into one GET form, for everyone", () => {
      render({
        project: withoutMoney(portal),
        rateAccess: false,
        compare: { ...compare, access: "none" },
      });

      const tick = screen.getByRole("checkbox", { name: "Comparar Plan B" });
      const form = document.getElementById(tick.getAttribute("form") ?? "");
      expect(form).toHaveAttribute("method", "get");
      expect(form).toHaveAttribute("action", "/projects/p1/compare");
      expect(tick).toHaveAttribute("name", "s");
      expect(tick).toHaveAttribute("value", "b");
      // Without rate access the comparison keeps it away: the form carries the page's ?access=.
      expect(form?.querySelector('input[name="access"]')).toHaveAttribute("value", "none");
      const ticks = screen.getAllByRole("checkbox");
      expect(ticks).toHaveLength(4);
      expect(new Set(ticks.map((each) => each.getAttribute("form"))).size).toBe(1);
      expect(within(card()).getByRole("checkbox", { name: "Comparar Plan A" })).toBeInTheDocument();
    });

    const tick = (name: string) => screen.getByRole("checkbox", { name: `Comparar ${name}` });
    const status = () => screen.getByRole("status");
    const submit = () => screen.queryByRole("button", { name: "Comparar" });

    it("says what to do until one is marked, with no bar to answer to", async () => {
      render({ compare });

      expect(status()).toHaveTextContent("Marca dos o tres escenarios para verlos lado a lado.");
      expect(submit()).toBeNull();
      expect(screen.queryByRole("button", { name: "Desmarcar" })).toBeNull();
      await expectNoAxeViolations();
    });

    it("counts what is marked in the same live region, and compares from two", async () => {
      const user = userEvent.setup();
      render({ compare });
      const live = status();
      await user.click(tick("Plan A"));
      expect(live).toHaveTextContent("1 marcado: marca otro para comparar.");
      expect(submit()).toHaveAttribute("aria-disabled", "true");
      expect(submit()).toHaveAccessibleDescription("1 marcado: marca otro para comparar.");
      await expectNoAxeViolations();

      await user.click(tick("Plan B"));
      expect(live).toHaveTextContent("2 marcados.");
      expect(status()).toBe(live);
      expect(submit()).toHaveAttribute("aria-disabled", "false");
      await user.click(tick("Plan B"));
      expect(live).toHaveTextContent("1 marcado");
      await user.click(tick("Plan A"));
      expect(submit()).toBeNull();
    });

    it("sends nothing until two are marked", async () => {
      const user = userEvent.setup();
      render({ compare });
      const sent = vi.fn((event: SubmitEvent) => {
        const prevented = event.defaultPrevented;
        event.preventDefault();
        return prevented;
      });
      document.addEventListener("submit", sent);

      await user.click(tick("Plan A"));
      await user.click(submit()!);
      await user.click(tick("Plan B"));
      await user.click(submit()!);
      document.removeEventListener("submit", sent);

      expect(sent.mock.results.map(({ value }) => value)).toEqual([true, false]);
    });

    it("turns off the others with three marked, and back on with one fewer", async () => {
      const user = userEvent.setup();
      render({ compare });
      for (const name of ["Plan A", "Plan B", "Vacantes"]) await user.click(tick(name));

      expect(status()).toHaveTextContent("3 marcados, el máximo.");
      expect(tick("Draft")).toBeDisabled();
      expect(tick("Plan A")).toBeEnabled();
      await expectNoAxeViolations();

      await user.click(tick("Plan B"));
      expect(tick("Draft")).toBeEnabled();
    });

    it("unmarks them all, and leads the focus back to the first", async () => {
      const user = userEvent.setup();
      render({ compare }, { locale: "en" });
      await user.click(screen.getByRole("checkbox", { name: "Compare Plan B" }));
      expect(status()).toHaveTextContent("1 marked: mark another one to compare.");
      await user.click(screen.getByRole("button", { name: "Unmark" }));

      for (const each of screen.getAllByRole("checkbox")) expect(each).not.toBeChecked();
      expect(screen.getByRole("checkbox", { name: "Compare Plan A" })).toHaveFocus();
      expect(screen.queryByRole("button", { name: "Unmark" })).toBeNull();
    });

    it("leads the focus back to the first even when it was turned off", async () => {
      const user = userEvent.setup();
      render({ compare });
      for (const name of ["Plan B", "Vacantes", "Draft"]) await user.click(tick(name));
      expect(tick("Plan A")).toBeDisabled();
      await user.click(screen.getByRole("button", { name: "Desmarcar" }));

      expect(tick("Plan A")).toBeEnabled();
      expect(tick("Plan A")).toHaveFocus();
    });

    it("counts the marks the browser brings back once the page shows, with no change said", () => {
      render({ compare });
      for (const name of ["Plan A", "Plan B"]) {
        (tick(name) as HTMLInputElement).checked = true;
      }
      fireEvent(window, new Event("pageshow"));

      expect(status()).toHaveTextContent("2 marcados.");
      expect(submit()).toHaveAttribute("aria-disabled", "false");
    });

    it("keeps two projects' marks apart, as a hidden page stays in the document", async () => {
      const user = userEvent.setup();
      render({ compare });
      render({ compare: { action: "/projects/p2/compare" } });
      const [first, second] = screen.getAllByRole("checkbox", { name: "Comparar Plan A" });
      await user.click(second!);

      const form = (of: HTMLElement) => document.getElementById(of.getAttribute("form")!);
      expect(form(first!)).toHaveAttribute("action", "/projects/p1/compare");
      expect(form(second!)).toHaveAttribute("action", "/projects/p2/compare");
      const [one, two] = screen.getAllByRole("status");
      expect(one).toHaveTextContent("Marca dos o tres");
      expect(two).toHaveTextContent("1 marcado");
    });

    it("gives each tick 44 px under a finger", () => {
      render({ compare });

      for (const each of screen.getAllByRole("checkbox")) {
        expect(each.closest("label")).toHaveClass("pointer-coarse:min-h-11");
      }
    });
  });
});
