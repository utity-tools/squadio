import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/test/render";

const mocks = vi.hoisted(() => ({
  account: null as null | { name: string; email: string },
  signUp: true,
  calls: [] as string[],
}));
vi.mock("@/auth/session", () => ({
  currentAccount: async () => {
    mocks.calls.push("request");
    return mocks.account;
  },
  signUpOpen: () => {
    mocks.calls.push("auth variables");
    return mocks.signUp;
  },
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => () => "Entrar" }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const { SignInWhenSignedOut } = await import("./sign-in-when-signed-out");

beforeEach(() => {
  mocks.account = null;
  mocks.signUp = true;
  mocks.calls = [];
});

describe("SignInWhenSignedOut", () => {
  it("offers signing in to a signed-out request while sign-up is open", async () => {
    renderWithIntl(<>{await SignInWhenSignedOut()}</>);

    expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/sign-in");
  });

  it("reads the request before the auth variables, which a build does not hold", async () => {
    await SignInWhenSignedOut();

    expect(mocks.calls).toEqual(["request", "auth variables"]);
  });

  it("offers nothing to a signed-in account", async () => {
    mocks.account = { name: "Ada Synthetic", email: "ada@squadio.example" };

    expect(await SignInWhenSignedOut()).toBeNull();
  });

  it("offers nothing while sign-up is off, as the sign-in page has no buttons then", async () => {
    mocks.signUp = false;

    expect(await SignInWhenSignedOut()).toBeNull();
  });
});
