import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/test/render";

import { LandingMenu } from "./landing-menu";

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

// Below lg the landing's sections and GitHub move to a ☰ menu (ADR 0018): a full-screen panel,
// as dark as the page, with big links and the two actions at the end. The language is in the footer.

const GUIDE = "/scenarios/6d656d6f-0000-4000-8000-000000000200";
let medias: { matches: boolean; listeners: Set<() => void> }[] = [];

beforeEach(() => {
  medias = [];
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => {
      const media = { matches: false, listeners: new Set<() => void>() };
      medias.push(media);
      return {
        get matches() {
          return media.matches;
        },
        addEventListener: (_: string, listener: () => void) => media.listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => media.listeners.delete(listener),
      };
    }),
  );
});

async function openMenu() {
  renderWithIntl(<LandingMenu />);
  const button = screen.getByRole("button", { name: "Abrir el menú" });
  await userEvent.click(button);
  return { button, menu: within(screen.getByRole("dialog", { name: "Menú" })) };
}

describe("LandingMenu", () => {
  it("is a button shown only below lg", () => {
    renderWithIntl(<LandingMenu />);

    expect(screen.getByRole("button", { name: "Abrir el menú" })).toHaveClass("lg:hidden");
  });

  it("is dark whatever the theme, as the page is", async () => {
    await openMenu();

    expect(screen.getByRole("dialog", { name: "Menú" })).toHaveAttribute("data-theme", "dark");
  });

  it("opens on the sections and GitHub, in the header's order", async () => {
    const { menu } = await openMenu();

    const links = within(menu.getByRole("navigation", { name: "Principal" })).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Equipo", "#equipo"],
      ["Escenarios", "#escenarios"],
      ["Plazos", "#plazos"],
      ["Permisos", "#permisos"],
      ["Novedades", "#novedades"],
      ["GitHub", "https://github.com/utity-tools/squadio"],
    ]);
  });

  it("ends with the demo and «Entrar»", async () => {
    const { menu } = await openMenu();

    expect(menu.getByRole("link", { name: "Probar la demo" })).toHaveAttribute("href", GUIDE);
    expect(menu.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/sign-in");
  });

  it("closes with Escape, back to its button", async () => {
    const { button } = await openMenu();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("closes once a section is followed", async () => {
    const { menu } = await openMenu();

    await userEvent.click(menu.getByRole("link", { name: "Novedades" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes when the window grows to lg, where the header shows the sections", async () => {
    await openMenu();

    act(() => {
      for (const media of medias) {
        media.matches = true;
        for (const listener of media.listeners) listener();
      }
    });

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
