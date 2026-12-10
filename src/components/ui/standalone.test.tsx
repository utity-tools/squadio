import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { Standalone, StandaloneCard } from "./standalone";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("Standalone", () => {
  it("is a page outside the app's frame: the logo leads home, one card, a quiet line below", async () => {
    renderWithIntl(
      <Standalone footer="Signed in as marc@example.test.">
        <StandaloneCard title="Join North Consulting" description="Lucía invites you as a member.">
          <button type="button">Accept</button>
        </StandaloneCard>
      </Standalone>,
    );

    // Every part sits in a landmark: the logo in a banner, the line below in the page's foot.
    expect(
      within(screen.getByRole("banner")).getByRole("link", { name: "Squadio" }),
    ).toHaveAttribute("href", "/");
    const main = screen.getByRole("main");
    expect(
      within(main).getByRole("heading", { level: 1, name: "Join North Consulting" }),
    ).toBeVisible();
    expect(main).toHaveTextContent("Lucía invites you as a member.");
    expect(within(main).getByRole("button", { name: "Accept" })).toBeVisible();
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Signed in as marc@example.test.");
    expect(main).not.toContainElement(screen.getByText("Signed in as marc@example.test."));
    await expectNoAxeViolations();
  });

  it("takes the standalone column, or the wide one for a state's drawing", () => {
    const { unmount } = renderWithIntl(<Standalone>content</Standalone>);
    expect(screen.getByRole("main")).toHaveClass("max-w-standalone");
    unmount();

    renderWithIntl(<Standalone width="wide">content</Standalone>);
    expect(screen.getByRole("main")).toHaveClass("max-w-dialog-wide");
  });

  it("draws no line below without a footer", () => {
    const { container } = renderWithIntl(<Standalone>content</Standalone>);

    expect(container.querySelector("[data-slot=standalone-footer]")).toBeNull();
  });

  it("hides the line below when what it holds renders nothing, as a part read later may", () => {
    const Nothing = () => null;
    const { container } = renderWithIntl(<Standalone footer={<Nothing />}>content</Standalone>);

    const footer = container.querySelector("[data-slot=standalone-footer]");
    expect(footer).toBeEmptyDOMElement();
    expect(footer).toHaveClass("empty:hidden");
  });

  it("draws itself inside another page, as the design system does, without the page's landmark", () => {
    renderWithIntl(
      <main>
        <Standalone inline footer="Signed in as marc@example.test.">
          <StandaloneCard title="Sign in" level={3} />
        </Standalone>
      </main>,
    );

    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 3, name: "Sign in" })).toBeVisible();
    // The logo is drawn without a link, and no landmark: the page around it has its own.
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });

  it("lets a card hold what it says when it is read later, without a description", () => {
    renderWithIntl(
      <StandaloneCard title="Sign in">
        <p>Read on the server.</p>
      </StandaloneCard>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    expect(screen.getByText("Read on the server.")).toBeVisible();
  });

  it("draws a solid card unless a page asks for glass, which lets its film show through", () => {
    const { rerender } = renderWithIntl(<StandaloneCard title="Sign in" />);
    const card = () =>
      screen.getByRole("heading", { name: "Sign in" }).parentElement!.parentElement!;

    expect(card()).toHaveClass("bg-card");

    rerender(<StandaloneCard title="Sign in" surface="glass" />);

    expect(card()).toHaveClass("bg-card/75", "backdrop-blur-xl");
    expect(card()).not.toHaveClass("bg-card");
  });
});
