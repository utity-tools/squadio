import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { ShellPlacement } from "@/components/shell/placement";
import { SidebarScopeProvider } from "@/components/shell/sidebar-tip";
import { THEME_COOKIE, readThemePreference } from "@/components/theme/theme";

import { AccountStatusView } from "./account-status";

const replace = vi.fn();
const signOut = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ replace }),
}));
vi.mock("./use-sign-out", () => ({
  useSignOut: () => ({ signOut, pending: false, failed: false }),
}));

// The account at the sidebar's foot (design system, N-01 and N-03): the avatar and the name open its
// name and email, the theme, the language and «Cerrar sesión»; signed out, the theme and an outline
// «Entrar». In the ☰ menu, 44 px rows.

beforeEach(() => {
  // Radix measures the tooltip it places.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  document.cookie = `${THEME_COOKIE}=; path=/; max-age=0`;
});

const renderInSidebar = (account: typeof ada | null, signUp = false) =>
  renderWithIntl(
    <ShellPlacement value="sidebar">
      <SidebarScopeProvider scope="editor">
        <AccountStatusView account={account} signUp={signUp} />
      </SidebarScopeProvider>
    </ShellPlacement>,
  );

const ada = { name: "Ada Synthetic", email: "ada@example.test" };

describe("AccountStatusView", () => {
  it("shows the account as an avatar that opens its name, email, language and sign-out", async () => {
    renderInSidebar(ada);

    const avatar = screen.getByRole("button", { name: "Cuenta: Ada Synthetic" });
    expect(avatar).toHaveTextContent("AS");
    // Open, the sidebar shows the name beside it; folded, the avatar alone, in the same place.
    expect(within(avatar).getByText("Ada Synthetic")).toHaveClass("sidebar-folded:hidden");
    expect(avatar).toHaveClass("h-9", "w-full", "justify-start");
    // An aria-label would have to include the initials, which are not words (WCAG 2.5.3).
    expect(avatar).not.toHaveAttribute("aria-label");
    await userEvent.click(avatar);

    const menu = screen.getByRole("menu");
    // The name and email are not items: the menu's description says them.
    expect(menu).toHaveAccessibleDescription(/Ada Synthetic.*ada@example\.test/);
    expect(within(menu).getByRole("group", { name: "Idioma" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitemradio", { name: "Español" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(within(menu).getByRole("menuitemradio", { name: "English" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Cerrar sesión" }));
    expect(signOut).toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
  });

  it("names the avatar in a tooltip when the sidebar is folded", async () => {
    renderInSidebar(ada);

    await userEvent.tab();

    expect(await screen.findByRole("tooltip")).toHaveTextContent("Cuenta: Ada Synthetic");
  });

  it("chooses the theme in its menu, which stays open to see it", async () => {
    renderInSidebar(ada);
    await userEvent.click(screen.getByRole("button", { name: /Cuenta/ }));

    const theme = within(screen.getByRole("menu")).getByRole("group", { name: "Tema" });
    expect(within(theme).getByRole("menuitemradio", { name: "Sistema" })).toBeChecked();
    await userEvent.click(within(theme).getByRole("menuitemradio", { name: "Oscuro" }));

    expect(readThemePreference(document.cookie)).toBe("dark");
    expect(within(theme).getByRole("menuitemradio", { name: "Oscuro" })).toBeChecked();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("changes the language on the same page, keeping its query", async () => {
    window.history.pushState({}, "", "/scenarios/abc?view=table#resumen");
    renderInSidebar(ada);

    await userEvent.click(screen.getByRole("button", { name: /Cuenta/ }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "English" }));

    expect(replace).toHaveBeenCalledWith("/scenarios/abc?view=table#resumen", { locale: "en" });
  });

  it("offers an outline «Entrar» while sign-up is open", () => {
    renderInSidebar(null, true);

    const signIn = screen.getByRole("link", { name: "Entrar" });
    expect(signIn).toHaveAttribute("href", "/sign-in");
    expect(signIn).toHaveClass("border-input");
  });

  it("shows nothing to sign in with while sign-up is off (ADR 0012)", () => {
    renderInSidebar(null);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    // The theme switch is in the account's place.
    expect(screen.getByRole("radiogroup", { name: "Tema" })).toBeInTheDocument();
  });

  describe("in the phone and tablet menu", () => {
    it("says who is signed in, offers the language and «Cerrar sesión» as a 44 px item", async () => {
      window.history.pushState({}, "", "/organization");
      renderWithIntl(
        <ShellPlacement value="menu">
          <AccountStatusView account={ada} signUp={false} />
        </ShellPlacement>,
      );

      expect(screen.getByText("Ada Synthetic")).toBeInTheDocument();
      expect(screen.getByText("ada@example.test")).toBeInTheDocument();
      const language = screen.getByRole("radiogroup", { name: "Idioma" });
      expect(language.parentElement).toHaveClass("[&_[role=radio]]:h-11");
      const spanish = within(language).getByRole("radio", { name: "Español" });
      expect(spanish).toBeChecked();
      expect(spanish).toHaveAttribute("lang", "es");
      await userEvent.click(within(language).getByRole("radio", { name: "English" }));
      expect(replace).toHaveBeenCalledWith("/organization", { locale: "en" });
      expect(screen.getByRole("button", { name: "Cerrar sesión" })).toHaveClass("min-h-11");
      expect(screen.queryByRole("link", { name: "Tu organización" })).not.toBeInTheDocument();
    });

    it("offers «Entrar» as a 44 px item while sign-up is open", () => {
      renderWithIntl(
        <ShellPlacement value="menu">
          <AccountStatusView account={null} signUp />
        </ShellPlacement>,
      );

      const signIn = screen.getByRole("link", { name: "Entrar" });
      expect(signIn).toHaveAttribute("href", "/sign-in");
      expect(signIn).toHaveClass("min-h-11");
    });
  });

  describe("has no accessibility violations", () => {
    it("with the avatar menu open", async () => {
      renderInSidebar(ada);
      await userEvent.click(screen.getByRole("button", { name: /Cuenta/ }));

      await expectNoAxeViolations();
    });

    it.each([
      ["signed in", ada],
      ["signed out", null],
    ])("in the ☰ menu, %s", async (_, account) => {
      renderWithIntl(
        <ShellPlacement value="menu">
          <AccountStatusView account={account} signUp />
        </ShellPlacement>,
      );

      await expectNoAxeViolations();
    });
  });
});
