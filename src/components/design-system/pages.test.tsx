import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentType } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ComponentsPage from "@/app/[locale]/design-system/components/page";
import FoundationsPage from "@/app/[locale]/design-system/foundations/page";
import NavigationPage from "@/app/[locale]/design-system/navigation/page";
import DecisionsPage from "@/app/[locale]/design-system/decisions/page";
import ActionsPage from "@/app/[locale]/design-system/actions/page";
import EditorPage from "@/app/[locale]/design-system/editor/page";
import HomePage from "@/app/[locale]/design-system/home/page";
import ImportPage from "@/app/[locale]/design-system/import/page";
import StatesPage from "@/app/[locale]/design-system/states/page";
import PatternsPage from "@/app/[locale]/design-system/patterns/page";
import { SITE_PAGES } from "@/lib/design-system/site-index";
import { renderSite } from "@/test/render-site";

import { Menus, Toasts } from "./components";
import { Motion } from "./foundations";
import { siteMetadata } from "./metadata";
import { FormPattern, List } from "./patterns";

const { locale } = vi.hoisted(() => ({ locale: { value: "es" as "es" | "en" } }));
vi.mock("@/i18n/locale", () => ({ assertLocale: async () => undefined }));
vi.mock("@/i18n/navigation", async (original) => ({
  ...(await original<object>()),
  // The account menu's sample changes the language; jsdom has no app router.
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => locale.value }));

const pages = {
  foundations: FoundationsPage,
  components: ComponentsPage,
  patterns: PatternsPage,
  navigation: NavigationPage,
  decisions: DecisionsPage,
  actions: ActionsPage,
  editor: EditorPage,
  home: HomePage,
  import: ImportPage,
  states: StatesPage,
};

// Radix measures the tooltip it places; jsdom has no ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

beforeEach(() => {
  locale.value = "es";
});

describe.each(["es", "en"] as const)("the site's pages in %s", (language) => {
  it.each(SITE_PAGES)("draw every section of $slug, with a word for each text", async (page) => {
    const error = vi.spyOn(console, "error");
    await renderSite(await pages[page.slug](), language);

    // The app's own pieces may be sections with an id too: the page's name themselves after it.
    const drawn = [...document.querySelectorAll("section[id]")]
      .filter((each) => each.getAttribute("aria-labelledby")?.startsWith(`${each.id}-title `))
      .map(({ id }) => id);
    expect(drawn).toEqual(page.sections.map(({ id }) => id));
    for (const { code } of page.sections) expect(screen.getByText(code)).toBeVisible();
    // next-intl tells a missing message through the console, and shows its key.
    expect(error).not.toHaveBeenCalled();
    expect(document.body).not.toHaveTextContent("DesignSystem.");
    error.mockRestore();
  });

  it.each(SITE_PAGES)("title $slug in the page's language", async ({ slug }) => {
    locale.value = language;
    const { title, description } = await siteMetadata(slug);

    const name = language === "es" ? "Sistema de diseño" : "Design system";
    expect(title).toMatch(new RegExp(`. · ${name}$`));
    expect(description).toBeTruthy();
  });
});

describe("the samples", () => {
  const click = async (Sample: ComponentType, name: string) => {
    const user = userEvent.setup();
    await renderSite(<Sample />);
    await user.click(screen.getByRole("button", { name }));
    return user;
  };

  it("move the bars when they are played", async () => {
    await click(Motion, "Reproducir");

    expect(document.querySelectorAll("#motion .w-full")).toHaveLength(4);
  });

  it.each([
    ["Orden: Riesgo", "Nombre", "Orden: Nombre"],
    ["Categoría: Todas", "Sénior", "Categoría: Sénior"],
  ])("%s shows what is chosen in its menu", async (menu, option, after) => {
    const user = await click(Menus, menu);
    await user.click(screen.getByRole("menuitemradio", { name: option }));

    expect(screen.getByRole("button", { name: after })).toBeVisible();
  });

  it("keep a result while the mouse is on it", async () => {
    const user = await click(Toasts, "Guardar revisión");
    const toast = document.querySelector<HTMLElement>("[aria-live] [data-slot=toast]")!;
    await user.hover(toast);
    await user.unhover(toast);

    expect(toast).toHaveTextContent("Revisión 3 guardada.");
  });

  it("fold the app's own sidebar, without touching the page's", async () => {
    const user = userEvent.setup();
    await renderSite(await NavigationPage());
    const sample = within(screen.getAllByRole("figure", { name: "Abierta" })[0]!);

    await user.click(sample.getByRole("button", { name: "Plegar la barra lateral" }));

    expect(sample.getByRole("button", { name: "Desplegar la barra lateral" })).toBeVisible();
    expect(document.documentElement.dataset.sidebarApp).toBeUndefined();
    // Its state is an ancestor's, so the rail itself folds.
    expect(sample.getByRole("navigation").closest("[data-sidebar-sample] > *")).toHaveClass(
      "sidebar-folded:w-14",
    );
    await user.click(sample.getByRole("button", { name: "Organización: Consultora Norte" }));
    await user.click(screen.getByRole("menuitemradio", { name: "Estudio Sur" }));
    expect(sample.getByRole("button", { name: "Organización: Estudio Sur" })).toBeVisible();
  });

  it.each(["Abrir panel", "Abrir diálogo"])("%s closes with Cancel", async (name) => {
    const user = await click(FormPattern, name);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("filter the list by its tab", async () => {
    const user = userEvent.setup();
    await renderSite(<List />);
    await user.click(screen.getByRole("tab", { name: /Con elegido/ }));

    expect(screen.getByText("Portal de clientes")).toBeVisible();
    expect(screen.queryByText("App de reservas")).toBeNull();
  });
});
