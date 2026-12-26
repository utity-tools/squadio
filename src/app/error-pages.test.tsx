import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { stubScreen } from "@/test/navigation";
import { renderWithIntl } from "@/test/render";

import LocaleError from "./[locale]/error";
import AppError from "./[locale]/(app)/error";
import InvitationError from "./[locale]/invitations/[id]/error";
import RevisionError from "./[locale]/revisions/[id]/error";

// A page that cannot be read keeps the app's frame, or stands alone where its page does, with a
// retry and a way out (board «Errores», 3). A page without an `error.tsx` at or above it would
// show Next.js's own page instead.

vi.mock("@/components/team-views/editor-width", () => import("@/test/editor-width"));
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
// design system's documentation. The locale's own error page answers for them, and for the frame.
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

    expect(framed).toContain("(app)/organization/members");
    expect(framed.filter((page) => !hasErrorPage(page))).toEqual([]);
  });

  it("catch the rest, and the app's frame itself, from the locale", () => {
    expect(existsSync(path.join(pages, "error.tsx"))).toBe(true);
  });
});

describe.each([
  { name: "AppError", ErrorPage: AppError, exit: "Ir a Inicio", href: "/home" },
  { name: "RevisionError", ErrorPage: RevisionError, exit: "Volver al inicio", href: "/" },
])("$name", ({ ErrorPage, exit, href }) => {
  it("says the page could not be opened, without the error's details", () => {
    renderWithIntl(<ErrorPage error={new Error("secret detail")} retry={() => {}} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "No se ha podido abrir esta página" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/secret detail/)).not.toBeInTheDocument();
  });

  it("offers a way out", () => {
    renderWithIntl(<ErrorPage error={new Error("down")} retry={() => {}} />);

    expect(screen.getByRole("link", { name: exit })).toHaveAttribute("href", href);
  });

  it("tries again on request", async () => {
    const retry = vi.fn();
    renderWithIntl(<ErrorPage error={new Error("down")} retry={retry} />, { locale: "en" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});

describe("the frame around a page's error", () => {
  it("is the layout's for the pages about the organization, so the page draws none", () => {
    renderWithIntl(<AppError error={new Error("down")} retry={() => {}} />);

    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
  });

  it("is the page's own for a revision, with Proyectos marked as its section", () => {
    renderWithIntl(<RevisionError error={new Error("down")} retry={() => {}} />);

    // The sidebar, from lg. Below it the editor has no top bar (ADR 0019): the page's own ways out.
    const sidebar = screen.getByRole("banner");
    expect(within(sidebar).getByRole("link", { name: "Squadio, Inicio" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Proyectos" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
  });
});

// Outside the app's frame they stand alone: the invitation, as its page does (P-06), and the locale's,
// for the landing, the sign-in page and a frame that fails (audit of 2026-12-11, R-02).
describe.each([
  { name: "InvitationError", ErrorPage: InvitationError },
  { name: "LocaleError", ErrorPage: LocaleError },
])("$name", ({ ErrorPage }) => {
  it("says the page could not be opened, without the error's details", () => {
    renderWithIntl(<ErrorPage error={new Error("secret detail")} retry={() => {}} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "No se ha podido abrir esta página" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/secret detail/)).not.toBeInTheDocument();
  });

  it("stands alone: its own banner with the logo, and a way to the start page", () => {
    renderWithIntl(<ErrorPage error={new Error("down")} retry={() => {}} />);

    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getByRole("banner")).toContainElement(
      screen.getByRole("link", { name: "Squadio" }),
    );
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
  });

  it("tries again on request", async () => {
    const retry = vi.fn();
    renderWithIntl(<ErrorPage error={new Error("down")} retry={retry} />, { locale: "en" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });

  it("gives the failure's reference, to say which one it was", () => {
    const failure = Object.assign(new Error("down"), { digest: "1234567890" });
    renderWithIntl(<ErrorPage error={failure} retry={() => {}} />);

    expect(screen.getByText(/1234567890/)).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    renderWithIntl(<ErrorPage error={new Error("down")} retry={() => {}} />);

    await expectNoAxeViolations();
  });
});
