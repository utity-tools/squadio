import { screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GUIDE_SCENARIO_ID } from "@/lib/demo/demo-ids";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import es from "../../../messages/es.json";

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
vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: "SignIn") =>
    createTranslator({ locale: "es", messages: es, namespace }),
}));
vi.mock("@/i18n/locale", () => ({ currentLocale: async () => "es" }));
vi.mock("@/i18n/navigation", () => ({
  getPathname: ({ href }: { href: string }) => href,
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const { SignInIntroLoading, SignInNote, SignInOptionsLoading } = await import("./sign-in-options");

beforeEach(() => {
  mocks.account = null;
  mocks.signUp = true;
  mocks.calls = [];
});

// The sign-in page's quiet line (P-06): only while sign-up is open, for someone signed out, does it
// point to the demo; while it is off, the card offers the demo itself.

describe("SignInNote", () => {
  it("offers the demo, without an account, to a signed-out request while sign-up is open", async () => {
    renderWithIntl(<>{await SignInNote()}</>);

    expect(screen.getByText(/¿Solo quieres mirar\?/)).toHaveTextContent(
      "¿Solo quieres mirar? Prueba la demo, sin cuenta.",
    );
    expect(screen.getByRole("link", { name: "Prueba la demo" })).toHaveAttribute(
      "href",
      `/scenarios/${GUIDE_SCENARIO_ID}`,
    );
  });

  it("says nothing while sign-up is off: the card offers the demo", async () => {
    mocks.signUp = false;

    expect(await SignInNote()).toBeNull();
  });

  it("says nothing to someone signed in", async () => {
    mocks.account = { name: "Marc", email: "marc@example.test" };

    expect(await SignInNote()).toBeNull();
  });

  it("reads the request before the auth variables, which a build does not hold", async () => {
    await SignInNote();

    expect(mocks.calls).toEqual(["request", "auth variables"]);
  });
});

// While the request is read, the card is there at its final size; tests/e2e/sign-in.spec.ts measures it.
describe("the card's outline", () => {
  it("says once that it is loading, and offers nothing yet", () => {
    renderWithIntl(
      <>
        <SignInIntroLoading />
        <SignInOptionsLoading />
      </>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Cargando…");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    renderWithIntl(
      <>
        <SignInIntroLoading />
        <SignInOptionsLoading />
      </>,
    );

    await expectNoAxeViolations();
  });

  it("keeps its room with words that nobody reads yet", () => {
    renderWithIntl(<SignInIntroLoading />);

    expect(screen.getByText(es.SignIn.closed).closest("[aria-hidden=true]")).not.toBeNull();
  });
});
