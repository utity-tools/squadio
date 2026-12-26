import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Portfolio, PortfolioProject, PortfolioScenario } from "@/lib/portfolio/portfolio";
import { missing, onTarget, overCap } from "@/lib/portfolio/portfolio.fixtures";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { Dashboard } from "./dashboard";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/components/ui/use-at-least", () => ({ useAtLeast: () => true }));

// Inicio (boards 01 and 14; board 04's «Qué verás aquí» for an empty organization), over the
// decisions of 2026-11-05. Synthetic names and figures.

const scenario = (
  id: string,
  name: string,
  { chosen = false, money = onTarget as PortfolioScenario["money"] } = {},
): PortfolioScenario => ({
  id,
  name,
  chosen,
  revisionId: chosen ? `${id}-revision` : null,
  derivedFromRevisionId: null,
  alternative: false,
  people: 3,
  openRoles: 0,
  effectiveHours: 1000,
  money,
});

const project = (
  id: string,
  name: string,
  scenarios: PortfolioScenario[],
  pricingModel: PortfolioProject["pricingModel"] = "fixed",
): PortfolioProject => ({
  id,
  name,
  client: "Demo Client",
  pricingModel,
  plannedPeriod: null,
  description: null,
  price: { cents: 20_000_000 },
  scenarios,
});

const projects = [
  project("portal", "Customer portal", [
    scenario("plan-a", "Plan A"),
    scenario("plan-b", "Plan B"),
  ]),
  project("tooling", "Internal tooling", [
    scenario("draft", "First draft", { money: missing([], { price: true }) }),
  ]),
  project(
    "mobile",
    "Mobile app",
    [scenario("delivery", "Delivery plan", { chosen: true })],
    "time_and_materials",
  ),
  project(
    "upkeep",
    "Platform upkeep",
    [scenario("run", "Run plan", { chosen: true })],
    "time_and_materials",
  ),
  project(
    "retainer",
    "Support retainer",
    [
      scenario("data", "Data platform", { money: missing(["data"]) }),
      scenario("over", "Over budget", { money: overCap }),
    ],
    "time_and_materials",
  ),
];

const portfolio: Portfolio = {
  rateAccess: true,
  projects,
  categories: [
    { id: "data", name: "Data Engineer" },
    { id: "pm", name: "Project Manager" },
    { id: "senior", name: "Senior Developer" },
  ],
  anyCategoryCosted: true,
  activePeople: 15,
  occupancy: [
    { category: { id: "pm", name: "Project Manager" }, percent: 60 },
    { category: { id: "senior", name: "Senior Developer" }, percent: 115 },
  ],
};

const withoutRates: Portfolio = {
  ...portfolio,
  rateAccess: false,
  projects: projects.map((p) => ({
    ...p,
    price: null,
    scenarios: p.scenarios.map((s) => ({ ...s, money: null })),
  })),
};

const empty: Portfolio = { ...portfolio, projects: [], occupancy: [] };

const withAlternative: Portfolio = {
  ...portfolio,
  projects: projects.map((p) =>
    p.id === "mobile"
      ? {
          ...p,
          scenarios: [
            ...p.scenarios,
            {
              ...scenario("alternative", "Delivery plan (alternativa)"),
              derivedFromRevisionId: "delivery-revision",
              alternative: true,
            },
          ],
        }
      : p,
  ),
};

const props = { organization: "Consultora Demo", today: "2026-11-05", canDecide: true };
const plain = (element: Element) => element.textContent?.replace(/[  ]/g, " ") ?? "";
const inbox = () => screen.getByRole("region", { name: "Te necesita" });
const tabs = () =>
  within(inbox())
    .getAllByRole("tab")
    .map((tab) => tab.textContent);
async function itemsOf(tab: string) {
  await userEvent.click(screen.getByRole("tab", { name: tab }));
  return within(inbox()).getAllByRole("listitem");
}
const glance = () =>
  within(screen.getByRole("list", { name: "De un vistazo" }))
    .getAllByRole("link")
    .map(plain);
const projectNames = () =>
  within(screen.getByRole("list", { name: "Proyectos" }))
    .getAllByRole("link")
    .map((link) => link.textContent);

describe("Dashboard", () => {
  it("names the organization and today", () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    expect(screen.getByRole("heading", { level: 1, name: "Inicio" })).toBeInTheDocument();
    expect(screen.getByText("Consultora Demo · jueves, 5 nov 2026")).toBeInTheDocument();
  });

  it("opens with four figures, amber where something is wrong", () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    expect(glance()).toEqual([
      "3 Por decidir",
      "4 Por corregir y avisos",
      "0 Proyectos bajo objetivo",
      "115 % Ocupación máx. hoy, Senior Developer",
    ]);
    expect(screen.getByText("4", { selector: "a > span" })).toHaveClass("text-status-warn-text");
    expect(screen.getByText("0", { selector: "a > span" })).not.toHaveClass(
      "text-status-warn-text",
    );
  });

  it("without rate access opens with open figures only", () => {
    renderWithIntl(<Dashboard portfolio={withoutRates} {...props} canDecide={false} />);

    expect(glance()).toEqual([
      "3 Por decidir",
      "2/5 Proyectos elegidos",
      "15 Personas activas",
      "115 % Ocupación máx. hoy, Senior Developer",
    ]);
  });

  it("counts one of each in the singular, and has no occupancy while nobody is active", () => {
    renderWithIntl(
      <Dashboard
        portfolio={{
          ...withoutRates,
          projects: withoutRates.projects.slice(2, 3),
          activePeople: 1,
          occupancy: [],
        }}
        {...props}
      />,
    );

    expect(glance()).toEqual(["0 Por decidir", "1/1 Proyecto elegido", "1 Persona activa"]);
  });

  it.each([
    { reader: "who may choose", shown: portfolio, canDecide: true, name: "Te necesita" },
    { reader: "who only reads", shown: portfolio, canDecide: false, name: "Pendiente" },
    {
      reader: "without rate access",
      shown: withoutRates,
      canDecide: false,
      name: "Por decidir 3",
    },
  ])("names the first section's tab for someone $reader", ({ shown, canDecide, name }) => {
    renderWithIntl(<Dashboard portfolio={shown} {...props} canDecide={canDecide} />);

    const sections = screen.getByRole("tablist", { name: "Inicio" });
    expect(within(sections).getAllByRole("tab")[0]).toHaveTextContent(new RegExp(`^${name}$`));
  });

  it("puts the riskiest projects first", () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    expect(projectNames()).toEqual([
      "Internal tooling",
      "Support retainer",
      "Customer portal",
      "Mobile app",
      "Platform upkeep",
    ]);
  });

  it("lists the projects with their margins, saying they are not added", () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    const panel = screen.getByRole("region", { name: "Proyectos" });
    expect(within(panel).getByRole("link", { name: "Ver todos" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(projectNames()).toHaveLength(5);
    expect(plain(panel)).toContain("63.356 € · 31,7 %");
    expect(panel).toHaveTextContent("Los márgenes de proyectos distintos no se suman.");
  });

  it("shows only the first five projects", () => {
    const more = [...projects, project("zeta", "Zeta", []), project("omega", "Omega", [])];
    renderWithIntl(<Dashboard portfolio={{ ...portfolio, projects: more }} {...props} />);

    expect(projectNames()).toHaveLength(5);
  });

  it("opens what needs the reader on what is left to decide, each with its verb and what is at stake", () => {
    renderWithIntl(<Dashboard portfolio={withAlternative} {...props} />);

    expect(tabs()).toEqual(["Por decidir 4", "Por corregir 3", "Avisos 1"]);
    expect(screen.getByRole("tab", { name: "Por decidir 4" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const items = within(inbox()).getAllByRole("listitem");
    const [portal, tooling, retainer, alternative] = items as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    // Two scenarios to compare, with the range of their margins (here both the same).
    expect(plain(portal)).toContain("Customer portal: sin escenario elegido");
    expect(plain(portal)).toContain("63.356 €");
    // A range carries the worst status of its scenarios.
    expect(within(portal).getByText("En objetivo")).toHaveAttribute("data-tone", "ok");
    expect(within(portal).getByRole("link", { name: "Comparar Customer portal" })).toHaveAttribute(
      "href",
      "/projects/portal",
    );
    // One scenario whose margin is pending: it is opened to be completed.
    expect(within(tooling).getByText("Pendiente")).toBeInTheDocument();
    expect(within(tooling).getByRole("link", { name: "Abrir Internal tooling" })).toBeVisible();
    // A range is pending while any of its scenarios is.
    expect(within(retainer).getByText("Pendiente")).toBeInTheDocument();
    // An alternative: its margin, and how much more it is than the chosen one's when it differs.
    expect(plain(alternative)).toContain("Delivery plan (alternativa): alternativa por revisar");
    expect(plain(alternative)).toContain("63.356 € · 31,7 %");
    expect(
      within(alternative).getByRole("link", {
        name: "Revisar Delivery plan (alternativa) de Mobile app",
      }),
    ).toHaveAttribute("href", "/scenarios/alternative");
  });

  it("says an item's state over its title, whether a status or pending", () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    const [portal, tooling] = within(inbox()).getAllByRole("listitem");
    expect(plain(portal!)).toMatch(/^En objetivoCustomer portal: /);
    expect(plain(tooling!)).toMatch(/^PendienteInternal tooling: /);
  });

  it("says how much more or less an alternative is than the chosen scenario", () => {
    const better = {
      ...withAlternative,
      projects: withAlternative.projects.map((p) => ({
        ...p,
        scenarios: p.scenarios.map((s) =>
          s.id === "alternative"
            ? { ...s, money: { ...onTarget, netMarginCents: 6_335_600 + 120_000 } }
            : s,
        ),
      })),
    };
    renderWithIntl(<Dashboard portfolio={better} {...props} />);

    const alternative = within(inbox()).getAllByRole("listitem")[3]!;
    expect(plain(alternative)).toContain("+1200 € frente al elegido");
  });

  it("shows nothing at stake without rate access", () => {
    renderWithIntl(<Dashboard portfolio={withoutRates} {...props} />);

    expect(plain(screen.getByRole("region", { name: "Por decidir 3" }))).not.toContain("€");
  });

  it("asks to decide on a project without scenarios", () => {
    renderWithIntl(
      <Dashboard
        portfolio={{ ...portfolio, projects: [project("idea", "Idea", [])] }}
        {...props}
      />,
    );

    expect(plain(within(inbox()).getByRole("listitem"))).toContain(
      "Idea: sin escenario elegidoDemo Client · sin escenarios todavía",
    );
  });

  it("lists each correction once, with where it applies and a link to it", async () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    const items = await itemsOf("Por corregir 3");
    expect(items.map(plain)).toEqual([
      "Coste de Data EngineerSupport retainer › Data platform · coste y márgenes pendientesAbrir Data platform de Support retainer",
      "Tarifa de venta de Data EngineerSupport retainer › Data platform · ingresos y márgenes pendientesAbrir Data platform de Support retainer",
      "Precio de Internal toolingInternal tooling › First draft · ingresos y márgenes pendientesAbrir Internal tooling",
    ]);
    expect(within(items[0]!).getByRole("link")).toHaveAttribute("href", "/scenarios/data");
    expect(within(items[2]!).getByRole("link")).toHaveAttribute("href", "/projects/tooling");
  });

  it("keeps an exceeded budget cap among the warnings", async () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    const items = await itemsOf("Avisos 1");
    expect(items.map(plain)).toEqual([
      "Tope de presupuesto superadoSupport retainer › Over budget · los ingresos superan el topeAbrir Over budget de Support retainer",
    ]);
    expect(within(items[0]!).getByRole("link")).toHaveAttribute("href", "/scenarios/over");
  });

  it("moves between the tabs with the arrows", async () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    await userEvent.click(screen.getByRole("tab", { name: "Por decidir 3" }));
    await userEvent.keyboard("{ArrowRight}");

    const fix = screen.getByRole("tab", { name: "Por corregir 3" });
    expect(fix).toHaveFocus();
    expect(fix).toHaveAttribute("aria-selected", "true");
  });

  it("asks for a project's planned period, with a link to the project", async () => {
    const withoutSpan = [
      project("tooling", "Internal tooling", [
        scenario("draft", "First draft", { money: missing([], { period: true }) }),
      ]),
    ];
    renderWithIntl(<Dashboard portfolio={{ ...portfolio, projects: withoutSpan }} {...props} />);

    const [item] = await itemsOf("Por corregir 1");
    expect(plain(item!)).toBe(
      "Periodo previsto de Internal toolingInternal tooling › First draft · costes y márgenes pendientesAbrir Internal tooling",
    );
    expect(within(item!).getByRole("link")).toHaveAttribute("href", "/projects/tooling");
  });

  it("says how many more scenarios a correction affects", async () => {
    const twice = projects.map((p) =>
      p.id === "portal"
        ? { ...p, scenarios: p.scenarios.map((s) => ({ ...s, money: missing(["data"]) })) }
        : p,
    );
    renderWithIntl(<Dashboard portfolio={{ ...portfolio, projects: twice }} {...props} />);

    expect((await itemsOf("Por corregir 3"))[0]).toHaveTextContent(
      "Customer portal › Plan A y 2 escenarios más · coste y márgenes pendientes",
    );
  });

  it("opens on the first tab that holds something", () => {
    const decided = [
      project("retainer", "Support retainer", [
        scenario("data", "Data platform", { chosen: true, money: missing(["data"]) }),
      ]),
    ];
    renderWithIntl(<Dashboard portfolio={{ ...portfolio, projects: decided }} {...props} />);

    expect(screen.getByRole("tab", { name: "Por corregir 1" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("says of each tab when nothing waits in it", async () => {
    const settled = [
      project("mobile", "Mobile app", [scenario("delivery", "Delivery plan", { chosen: true })]),
    ];
    renderWithIntl(<Dashboard portfolio={{ ...portfolio, projects: settled }} {...props} />);

    expect(inbox()).toHaveTextContent("Nada por decidir.");
    expect(inbox().querySelector('[data-scene="done"]')).toBeInTheDocument();
    expect(within(inbox()).queryByRole("heading", { name: "Nada por decidir." })).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Por corregir 0" }));
    expect(inbox()).toHaveTextContent("Nada que corregir.");
    await userEvent.click(screen.getByRole("tab", { name: "Avisos 0" }));
    expect(inbox()).toHaveTextContent("Sin avisos.");
  });

  it("tells a reader who cannot choose what waits on the organization, not on them", () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} canDecide={false} />);

    expect(screen.queryByRole("region", { name: "Te necesita" })).toBeNull();
    const panel = screen.getByRole("region", { name: "Pendiente de la organización" });
    expect(within(panel).getAllByRole("tab")).toHaveLength(3);
  });

  it("without rate access lists only what is left to decide, without tabs", () => {
    renderWithIntl(<Dashboard portfolio={withoutRates} {...props} canDecide={false} />);

    const panel = screen.getByRole("region", { name: "Por decidir 3" });
    expect(within(panel).getAllByRole("listitem")).toHaveLength(3);
    expect(within(panel).queryByRole("tab")).toBeNull();
  });

  it("shows today's occupancy by category, a full bar in the brand's solid past 100%", () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} />);

    const panel = screen.getByRole("region", { name: "Ocupación hoy por categoría" });
    expect(panel).toHaveTextContent(
      "Ocupación de hoy según los escenarios elegidos en Squadio. No es la disponibilidad durante los proyectos.",
    );
    const items = within(panel).getAllByRole("listitem");
    expect(items.map(plain)).toEqual(["Project Manager60 %", "Senior Developer115 %"]);
    const bars = panel.querySelectorAll<HTMLElement>("[data-slot='occupancy-bar']");
    expect(bars[0]).toHaveStyle({ width: "60%" });
    expect(bars[1]).toHaveStyle({ width: "100%" });
    // Occupancy is never red: past 100% the bar is the brand's solid, and so is its figure.
    expect(bars[1]).toHaveClass("bg-brand-solid");
    expect(within(items[1]!).getByText("115 %")).toHaveClass("text-brand-text");
  });

  it("without rate access shows projects, their scenario, people and occupancy, and no money", () => {
    const { container } = renderWithIntl(<Dashboard portfolio={withoutRates} {...props} />);

    expect(screen.queryByText("Por corregir", { exact: false })).toBeNull();
    expect(screen.queryByText("bajo objetivo", { exact: false })).toBeNull();
    expect(plain(container)).not.toMatch(/€|Pendiente|Falta|Aviso/);
    expect(screen.getByRole("region", { name: "Proyectos" })).toHaveTextContent("Delivery plan");
    expect(screen.getByRole("region", { name: "Ocupación hoy por categoría" })).toBeInTheDocument();
  });

  it("shows an empty organization only what it will see here", () => {
    renderWithIntl(
      <Dashboard portfolio={empty} organization="Mi consultora" today="2026-11-05" canDecide />,
    );

    expect(screen.getByText("Mi consultora · tu organización está lista")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Qué verás aquí" })).toHaveTextContent(
      "Cuando tengas proyectos, este Inicio te enseña sus márgenes, lo que falta por corregir y la ocupación de hoy.",
    );
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("tells an empty organization without rate access about scenarios, not margins", () => {
    renderWithIntl(
      <Dashboard
        portfolio={{ ...empty, rateAccess: false }}
        organization="Mi consultora"
        today="2026-11-05"
        canDecide={false}
      />,
    );

    expect(screen.getByRole("region", { name: "Qué verás aquí" })).toHaveTextContent(
      "Cuando tengas proyectos, este Inicio te enseña sus escenarios elegidos y la ocupación de hoy.",
    );
  });

  it("speaks English under /en", async () => {
    renderWithIntl(<Dashboard portfolio={portfolio} {...props} organization="Demo Consultancy" />, {
      locale: "en",
    });

    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(screen.getByText("Demo Consultancy · Thursday, Nov 5, 2026")).toBeInTheDocument();
    const needs = screen.getByRole("region", { name: "Needs you" });
    await userEvent.click(within(needs).getByRole("tab", { name: "To fix 3" }));
    expect(within(needs).getAllByRole("listitem")[0]).toHaveTextContent("Cost of Data Engineer");
  });

  it("has no accessibility violations, full, without rate access and empty", async () => {
    for (const shown of [withAlternative, withoutRates, empty]) {
      const { unmount } = renderWithIntl(<Dashboard portfolio={shown} {...props} />);
      await expectNoAxeViolations();
      unmount();
    }
  });

  describe("«Primeros pasos»", () => {
    const newProject = { next: <button>Nuevo proyecto</button>, later: <button>Más tarde</button> };
    const fresh: Portfolio = {
      ...empty,
      categories: [],
      anyCategoryCosted: false,
      activePeople: 0,
    };
    const render = (shown: Portfolio) =>
      renderWithIntl(<Dashboard portfolio={shown} {...props} newProject={newProject} />);
    const steps = () => screen.getByRole("region", { name: "Primeros pasos" });

    it("lists the four steps of an empty organization, the first one next, alone with its action", () => {
      render(fresh);

      expect(steps()).toHaveTextContent("0 de 4");
      const items = within(steps()).getAllByRole("listitem");
      expect(items).toHaveLength(4);
      expect(items[0]).toHaveAttribute("aria-current", "step");
      expect(items[1]).not.toHaveAttribute("aria-current");
      expect(within(items[0]!).getByRole("link", { name: "Importar categorías" })).toHaveAttribute(
        "href",
        "/import",
      );
      // Only the step that is next carries its action, on the subtle surface (I-02).
      expect(items[0]).toHaveClass("bg-subtle");
      for (const later of items.slice(1)) {
        expect(within(later).queryByRole("link")).toBeNull();
        expect(within(later).queryByRole("button")).toBeNull();
        expect(later).not.toHaveClass("bg-subtle");
      }
      expect(screen.queryByRole("region", { name: "Qué verás aquí" })).toBeNull();
    });

    it("ticks a step done, in words too, without its actions, and makes the next one primary", () => {
      render({ ...fresh, anyCategoryCosted: true, activePeople: 1 });

      expect(steps()).toHaveTextContent("2 de 4");
      const items = within(steps()).getAllByRole("listitem");
      expect(items[0]).toHaveTextContent("Categorías y costes · Hecho");
      expect(within(items[0]!).queryByRole("link")).toBeNull();
      expect(items[2]).toHaveAttribute("aria-current", "step");
      expect(within(items[2]!).getByRole("button", { name: "Nuevo proyecto" })).toBeInTheDocument();
    });

    it("offers both ways to add people when they are next", () => {
      render({ ...fresh, anyCategoryCosted: true });

      const next = within(steps()).getAllByRole("listitem")[1]!;
      expect(within(next).getByRole("link", { name: "Importar personas" })).toHaveAttribute(
        "href",
        "/import?file=people",
      );
      expect(within(next).getByRole("link", { name: "Añadir personas a mano" })).toHaveAttribute(
        "href",
        "/people",
      );
    });

    it("leads to choosing in the only project, or to those left to decide", () => {
      const started = (count: number): Portfolio => ({
        ...portfolio,
        projects: projects.slice(0, count),
      });
      const { unmount } = render(started(1));
      expect(within(steps()).getByRole("link", { name: "Abrir el proyecto" })).toHaveAttribute(
        "href",
        "/projects/portal",
      );
      unmount();

      render(started(2));
      expect(within(steps()).getByRole("link", { name: "Ver proyectos" })).toHaveAttribute(
        "href",
        "/projects?tab=decide",
      );
      expect(inbox()).toBeInTheDocument();
      // One primary action: the next step's. The header's «Nuevo proyecto» steps back.
      expect(screen.getByRole("button", { name: "Más tarde" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Nuevo proyecto" })).toBeNull();
    });

    it("offers «Nuevo proyecto» once, and goes when the four are done", () => {
      render(portfolio);

      expect(screen.queryByRole("region", { name: "Primeros pasos" })).toBeNull();
      expect(screen.getAllByRole("button", { name: "Nuevo proyecto" })).toHaveLength(1);
      expect(screen.queryByRole("link", { name: "Ver proyectos" })).toBeNull();
    });

    it("is not for someone who may not create projects", () => {
      renderWithIntl(<Dashboard portfolio={fresh} {...props} />);

      expect(screen.queryByRole("region", { name: "Primeros pasos" })).toBeNull();
    });

    it("speaks English, and has no accessibility violations", async () => {
      renderWithIntl(<Dashboard portfolio={fresh} {...props} newProject={newProject} />, {
        locale: "en",
      });

      expect(screen.getByRole("region", { name: "First steps" })).toHaveTextContent("0 of 4");
      await expectNoAxeViolations();
    });
  });
});
