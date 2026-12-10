import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { SignInFrame } from "./sign-in-frame";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// jsdom has no matchMedia; the film's own tests cover when it plays.
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })),
  );
});

describe("SignInFrame", () => {
  it("is always dark, with the logo in the banner and the brand's words beside the card", async () => {
    const { container } = renderWithIntl(
      <SignInFrame note="Or try the demo.">
        <h1>Entrar en Squadio</h1>
      </SignInFrame>,
    );

    expect(container.firstElementChild).toHaveAttribute("data-theme", "dark");
    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("link", { name: "Squadio" })).toHaveAttribute("href", "/");
    expect(
      within(screen.getByRole("main")).getByText("Toma la decisión correcta antes de firmar"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("main")).getByRole("heading", { name: "Entrar en Squadio" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Or try the demo.")).toHaveAttribute("data-slot", "sign-in-note");
    expect(within(screen.getByRole("contentinfo")).getByText("© 2026 Squadio")).toBeInTheDocument();
    await expectNoAxeViolations();
  });

  it("speaks English under /en", () => {
    renderWithIntl(
      <SignInFrame note={null}>
        <h1>Sign in to Squadio</h1>
      </SignInFrame>,
      { locale: "en" },
    );

    expect(screen.getByText("Make the right call before you sign")).toBeInTheDocument();
    expect(screen.getByText(/A staffing simulator for consultancies/)).toBeInTheDocument();
  });
});
