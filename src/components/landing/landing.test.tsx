import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/test/render";

import { Landing } from "./landing";

// next/font runs in Next's build only.
vi.mock("./landing-font", () => ({ inter: { variable: "font-inter" } }));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    locale,
    children,
    ...props
  }: { href: string; locale?: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={locale === "en" ? `/en${href === "/" ? "" : href}` : href} {...props}>
      {children}
    </a>
  ),
}));

// jsdom has no matchMedia: the menu listens for lg, and reduced motion is on, so every panel and
// figure shows its end state, as the page promises (ADR 0018).
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("reduce"),
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    })),
  );
  // Motion watches the panels come into view; nothing in jsdom ever does.
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

const GUIDE = "/scenarios/6d656d6f-0000-4000-8000-000000000200";
const REPOSITORY = "https://github.com/utity-tools/squadio";

describe("Landing", () => {
  it("says what Squadio is for in its heading, on a stage that is always dark", () => {
    const { container } = renderWithIntl(<Landing />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Toma la decisión correcta antes de firmar" }),
    ).toBeVisible();
    expect(container.firstElementChild).toHaveAttribute("data-theme", "dark");
  });

  it("leads from the header to each section, GitHub, «Entrar» and the demo", () => {
    renderWithIntl(<Landing />);
    const header = within(screen.getByRole("banner"));

    const sections = header.getByRole("navigation", { name: "Principal" });
    expect(
      within(sections)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["#equipo", "#escenarios", "#plazos", "#permisos", "#novedades", REPOSITORY]);
    expect(header.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/sign-in");
    expect(header.getByRole("link", { name: "Probar la demo" })).toHaveAttribute("href", GUIDE);
  });

  it("has a section for each anchor the header links, named by its heading", () => {
    renderWithIntl(<Landing />);

    for (const [id, name] of [
      ["equipo", "Monta tu squad"],
      ["escenarios", "Compara y elige"],
      ["plazos", "Cambia el plazo, mira el margen"],
      ["permisos", "Comparte el equipo, no las tarifas"],
      ["novedades", "Novedades"],
    ]) {
      expect(screen.getByRole("region", { name })).toHaveAttribute("id", id);
    }
  });

  it("sets the hero over the film of Plan A, on every screen", () => {
    renderWithIntl(<Landing />);
    const hero = within(
      screen.getByRole("region", { name: "Toma la decisión correcta antes de firmar" }),
    );

    const film = hero.getByRole("img", {
      name: /^Plan A de Customer portal: margen neto 63\.356\s€, 31,7\s%\.$/,
    });
    // A phone gets the film too: no source hands it an empty frame.
    expect(film.querySelector("picture source[media='(max-width: 47.999rem)']")).toBeNull();
    // With reduced motion, the film's last frame, in the page's language.
    expect(film.querySelector("source[media='(prefers-reduced-motion: reduce)']")).toHaveAttribute(
      "srcset",
      "/film/live-figures-v1.es-last.jpg",
    );
  });

  it("shows a plate of the product in each feature, named with the figures it shows", () => {
    renderWithIntl(<Landing />);

    for (const [section, plate, name] of [
      [
        "Monta tu squad",
        "squad",
        /^Equipo de Customer portal: .* margen neto sigue en 63\.356\s€, 31,7\s%\.$/,
      ],
      [
        "Compara y elige",
        "compare",
        /^Plan A: margen neto 63\.356\s€, 31,7\s%\. Plan B: margen neto 76\.078\s€, 38\s%\. Plan C: margen neto 38\.514\s€, 19,3\s%\. Elegido: Plan B\.$/,
      ],
      [
        "Cambia el plazo, mira el margen",
        "dates",
        /^Calendario de Customer portal: una semana más, del 29 sept al 6 oct, al mismo precio\. El margen neto pasa de 31,7\s% a 58\.103\s€, 29,1\s%\.$/,
      ],
      ["Comparte el equipo, no las tarifas", "share", /^Equipo de Customer portal sin acceso/],
    ] as const) {
      const image = within(screen.getByRole("region", { name: section })).getByRole("img", {
        name,
      });
      expect(decodeURIComponent(image.getAttribute("src") ?? "")).toContain(
        `/landing/${plate}-v1.es.png`,
      );
      expect(image).toHaveAttribute("loading", "lazy");
    }
  });

  it("shows the plates and the film in English on /en", () => {
    renderWithIntl(<Landing />, { locale: "en" });

    const plate = within(screen.getByRole("region", { name: "Compare and choose" })).getByRole(
      "img",
      { name: /Chosen: Plan B\.$/ },
    );
    expect(decodeURIComponent(plate.getAttribute("src") ?? "")).toContain(
      "/landing/compare-v1.en.png",
    );
    expect(
      document.querySelector("source[srcset='/film/live-figures-v1.en-last.jpg']"),
    ).not.toBeNull();
  });

  it("keys a lead's words in the spark, inside its sentence", () => {
    renderWithIntl(<Landing />);

    expect(
      screen.getByText(/Forma tu squad para cada proyecto, compara escenarios y elige con/),
    ).toHaveTextContent(
      "Forma tu squad para cada proyecto, compara escenarios y elige con el margen delante.",
    );
  });

  it("gives the statement's second sentence once, for copying and reading aloud", () => {
    renderWithIntl(<Landing />);

    const sentence = "Construido para validar equipo y alcance antes de firmar el proyecto.";
    const statement = screen.getByText(/Un simulador de staffing para consultoras\./);
    expect(statement.textContent?.split(sentence)).toHaveLength(2);
  });

  it("lists four features under each section", () => {
    renderWithIntl(<Landing />);
    const team = within(screen.getByRole("region", { name: "Monta tu squad" }));

    expect(team.getByRole("list", { name: "Funciones" }).querySelectorAll("li").length).toBe(4);
  });

  it("says which versions shipped, on their release day, and which is in progress", () => {
    renderWithIntl(<Landing />);
    const changelog = within(screen.getByRole("region", { name: "Novedades" }));
    const versions = changelog.getAllByRole("listitem");

    expect(versions).toHaveLength(4);
    expect(versions[0]).toHaveTextContent(/v0\.7En curso.*Se publica este mes/);
    expect(versions[1]).toHaveTextContent(/v0\.6Publicada.*Publicada el 26 nov 2026/);
    expect(changelog.getByRole("link", { name: "Ver todas" })).toHaveAttribute(
      "href",
      `${REPOSITORY}/releases`,
    );
  });

  it("counts the documented decisions and leads to them", () => {
    renderWithIntl(<Landing />);

    expect(screen.getByText(/Squadio es un proyecto abierto/)).toHaveTextContent(
      "Squadio es un proyecto abierto: 19 decisiones documentadas, tests en cada commit.",
    );
    expect(screen.getByRole("link", { name: "Leer las decisiones" })).toHaveAttribute(
      "href",
      `${REPOSITORY}/tree/main/docs/adr`,
    );
  });

  it("closes with the demo and the repository", () => {
    renderWithIntl(<Landing />);
    const close = within(
      screen.getByRole("region", {
        name: "Creado para estrategas del negocio. Prueba Squadio hoy.",
      }),
    );

    expect(close.getByRole("link", { name: "Probar la demo" })).toHaveAttribute("href", GUIDE);
    expect(close.getByRole("link", { name: "Ver repositorio" })).toHaveAttribute(
      "href",
      REPOSITORY,
    );
  });

  it("offers the language in the footer, the current one marked, and no theme switch", () => {
    renderWithIntl(<Landing />);
    const footer = within(screen.getByRole("contentinfo"));

    const languages = within(footer.getByRole("navigation", { name: "Idioma" }));
    expect(languages.getByRole("link", { name: "Español" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(languages.getByRole("link", { name: "English" })).toHaveAttribute("href", "/en");
    expect(footer.queryByRole("radiogroup")).toBeNull();
    expect(footer.getByRole("link", { name: "Código en GitHub" })).toHaveAttribute(
      "href",
      REPOSITORY,
    );
    expect(footer.getByRole("link", { name: "Sistema de diseño" })).toHaveAttribute(
      "href",
      "/design-system",
    );
  });

  it("reads in English too", () => {
    renderWithIntl(<Landing />, { locale: "en" });

    expect(
      screen.getByRole("heading", { level: 1, name: "Make the right call before you sign" }),
    ).toBeVisible();
    expect(screen.getByRole("region", { name: "Changelog" })).toBeInTheDocument();
  });
});
