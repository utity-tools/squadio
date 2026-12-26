import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  HomeLoading,
  ImportLoading,
  MembersLoading,
  OrganizationLoading,
  PeopleLoading,
  ProjectsLoading,
} from "@/components/shell/page-loading";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

// While a page inside the app's frame is read, its outline is there (audit of 2026-12-11, R-01):
// from a `loading.tsx` at or above it, or from the fallback of the Suspense its content is in.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// The landing, the catch-all not found, the design system's documentation, which reads nothing, and
// the sign-in page, whose card is drawn apart.
const OUTSIDE_THE_FRAME = [/^$/, /^\[\.\.\.rest\]$/, /^sign-in$/, /^design-system(\/|$)/];

const pages = path.join(__dirname, "[locale]");

/** The directories with a page, relative to the locale's. */
function pagesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return pagesIn(path.join(dir, entry.name));
    return entry.name === "page.tsx" ? [path.relative(pages, dir).split(path.sep).join("/")] : [];
  });
}

function hasOutline(page: string): boolean {
  const segments = page.split("/");
  const above = segments.some((_, index) =>
    existsSync(path.join(pages, ...segments.slice(0, index + 1), "loading.tsx")),
  );
  const source = readFileSync(path.join(pages, page, "page.tsx"), "utf8");
  return above || /<Suspense fallback=\{<\w+Loading \/>\}>/.test(source);
}

describe("loading pages", () => {
  it("outline every page inside the app's frame", () => {
    const framed = pagesIn(pages).filter(
      (page) => !OUTSIDE_THE_FRAME.some((outside) => outside.test(page)),
    );

    expect(framed).toContain("(app)/organization/members");
    expect(framed.filter((page) => !hasOutline(page))).toEqual([]);
  });
});

describe.each([
  { name: "HomeLoading", Outline: HomeLoading, title: "Inicio" },
  { name: "ProjectsLoading", Outline: ProjectsLoading, title: "Proyectos" },
  { name: "PeopleLoading", Outline: PeopleLoading, title: "Personas" },
  { name: "ImportLoading", Outline: ImportLoading, title: "Importar desde una hoja de cálculo" },
  // Its name is not known yet: what the page is stands in for it, for screen readers alone.
  { name: "OrganizationLoading", Outline: OrganizationLoading, title: "Tu organización" },
  { name: "MembersLoading", Outline: MembersLoading, title: "Miembros" },
])("$name", ({ Outline, title }) => {
  it("says once that the page is loading", () => {
    renderWithIntl(<Outline />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando…");
  });

  it("reads its title from the start", () => {
    renderWithIntl(<Outline />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
  });

  it("has no accessibility violations", async () => {
    renderWithIntl(<Outline />);

    await expectNoAxeViolations();
  });

  it("draws what is coming out of the accessibility tree", () => {
    const { container } = renderWithIntl(<Outline />);

    const shapes = [...container.querySelectorAll("[data-slot=skeleton]")];
    expect(shapes.length).toBeGreaterThan(0);
    expect(shapes.filter((shape) => !shape.closest("[aria-hidden=true]"))).toEqual([]);
  });
});

describe("MembersLoading", () => {
  it("leads back to the organization while the members load", () => {
    renderWithIntl(<MembersLoading />, { locale: "en" });

    expect(screen.getByRole("link", { name: "Your organization" })).toHaveAttribute(
      "href",
      "/organization",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
  });
});
