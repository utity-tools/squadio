import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { stubScreen } from "@/test/navigation";
import { renderWithIntl } from "@/test/render";

import ImportError from "./[locale]/import/error";
import InvitationError from "./[locale]/invitations/[id]/error";
import OrganizationError from "./[locale]/organization/error";
import PeopleError from "./[locale]/people/error";
import RevisionError from "./[locale]/revisions/[id]/error";

// A page that cannot be read keeps the app's frame, or stands alone where its page does, with a
// retry and a way out (board «Errores», 3). A page without an `error.tsx` at or above it would
// show Next.js's own page instead.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  stubScreen({ wide: true });
});

// Pages outside the app's frame: the landing, the catch-all not found, the sign-in page and the
// design system's documentation.
const OUTSIDE_THE_FRAME = [/^$/, /^\[\.\.\.rest\]$/, /^sign-in$/, /^design-system(\/|$)/];

const pages = path.join(__dirname, "[locale]");

/** The directories with a page, relative to the locale's. */
function pagesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return pagesIn(path.join(dir, entry.name));
    return entry.name === "page.tsx" ? [path.relative(pages, dir).split(path.sep).join("/")] : [];
  });
}

function hasErrorPage(page: string): boolean {
  const segments = page.split("/");
  return segments.some((_, index) =>
    existsSync(path.join(pages, ...segments.slice(0, index + 1), "error.tsx")),
  );
}

describe("error pages", () => {
  it("catch every page inside the app's frame", () => {
    const framed = pagesIn(pages).filter(
      (page) => !OUTSIDE_THE_FRAME.some((outside) => outside.test(page)),
    );

    expect(framed).toContain("organization/members");
    expect(framed.filter((page) => !hasErrorPage(page))).toEqual([]);
  });
});

describe.each([
  { name: "PeopleError", ErrorPage: PeopleError, exit: "home", section: "Personas" },
  { name: "ImportError", ErrorPage: ImportError, exit: "home", section: null },
  { name: "OrganizationError", ErrorPage: OrganizationError, exit: "home", section: null },
  { name: "RevisionError", ErrorPage: RevisionError, exit: "start", section: "inside-projects" },
])("$name", ({ ErrorPage, exit, section }) => {
  it("says the page could not be opened, without the error's details", () => {
    renderWithIntl(<ErrorPage error={new Error("secret detail")} retry={() => {}} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "No se ha podido abrir esta página" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/secret detail/)).not.toBeInTheDocument();
  });

  it("keeps the app's frame, with its section marked and a way out", () => {
    const { container } = renderWithIntl(<ErrorPage error={new Error("down")} retry={() => {}} />);

    // Both banners are in jsdom's document: the top bar below lg, the sidebar from lg (ADR 0017).
    const banners = screen.getAllByRole("banner");
    expect(banners).toHaveLength(2);
    for (const banner of banners) {
      expect(within(banner).getByRole("link", { name: "Squadio, Inicio" })).toBeInTheDocument();
    }
    expect(
      screen.getByRole("link", { name: exit === "home" ? "Ir a Inicio" : "Volver al inicio" }),
    ).toHaveAttribute("href", exit === "home" ? "/home" : "/");
    const marked = [...container.querySelectorAll("[aria-current]")];
    if (section === null) expect(marked).toEqual([]);
    else if (section === "inside-projects") {
      // Its section is marked without being the current page.
      for (const link of marked) expect(link).toHaveAttribute("aria-current", "true");
      expect(marked[0]).toHaveTextContent("Proyectos");
    } else {
      expect(marked[0]).toHaveTextContent(section);
      expect(marked[0]).toHaveAttribute("aria-current", "page");
    }
  });

  it("tries again on request", async () => {
    const retry = vi.fn();
    renderWithIntl(<ErrorPage error={new Error("down")} retry={retry} />, { locale: "en" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});

// The invitation stands alone outside the app's frame, as its page does (P-06).
describe("InvitationError", () => {
  it("says the page could not be opened, without the error's details", () => {
    renderWithIntl(<InvitationError error={new Error("secret detail")} retry={() => {}} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "No se ha podido abrir esta página" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/secret detail/)).not.toBeInTheDocument();
  });

  it("stands alone: its own banner with the logo, and a way to the start page", () => {
    renderWithIntl(<InvitationError error={new Error("down")} retry={() => {}} />);

    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getByRole("banner")).toContainElement(
      screen.getByRole("link", { name: "Squadio" }),
    );
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
  });

  it("tries again on request", async () => {
    const retry = vi.fn();
    renderWithIntl(<InvitationError error={new Error("down")} retry={retry} />, { locale: "en" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
