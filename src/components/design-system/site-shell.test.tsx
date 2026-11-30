import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SITE_PAGES } from "@/lib/design-system/site-index";
import { renderSite } from "@/test/render-site";

import { SiteHome } from "./site-home";
import { SiteShell } from "./site-shell";

const { pathname } = vi.hoisted(() => ({ pathname: { value: "/design-system" } }));
vi.mock("@/i18n/navigation", async (original) => ({
  ...(await original<object>()),
  usePathname: () => pathname.value,
}));

/** jsdom lays nothing out, so the phone's index and the desktop's are both there. */
const index = () => screen.getByRole("complementary");

beforeEach(() => {
  pathname.value = "/design-system";
});

describe("the site's index", () => {
  it("links every page and marks the open one, with its sections", async () => {
    pathname.value = "/design-system/foundations";
    await renderSite(<SiteShell>x</SiteShell>);

    const nav = within(index());
    expect(nav.getByRole("link", { name: "Fundamentos" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Tipografía" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/design-system\/foundations#type$/),
    );
  });

  it("finds a section by its name, without accents, and by its code", async () => {
    const user = userEvent.setup();
    await renderSite(<SiteShell>x</SiteShell>);
    const search = within(index()).getByRole("searchbox");

    await user.type(search, "tipografia");
    expect(within(index()).getByRole("link", { name: "Tipografía" })).toBeVisible();
    expect(within(index()).queryByRole("link", { name: "Unidades" })).toBeNull();

    await user.clear(search);
    await user.type(search, "f-09");
    expect(within(index()).getByRole("link", { name: "Unidades" })).toBeVisible();
  });

  it("says when nothing matches", async () => {
    const user = userEvent.setup();
    await renderSite(<SiteShell>x</SiteShell>, "en");

    await user.type(within(index()).getByRole("searchbox"), "zzz");

    expect(within(index()).getByRole("status")).toHaveTextContent("Nothing matches “zzz”.");
  });

  it("offers the same page in the other language", async () => {
    pathname.value = "/design-system/foundations";
    await renderSite(<SiteShell>x</SiteShell>);

    expect(screen.getByRole("link", { name: /English/ })).toHaveAttribute(
      "href",
      "/en/design-system/foundations",
    );
  });
});

describe("the introduction", () => {
  it("links every page and counts its sections", async () => {
    await renderSite(<SiteHome />, "en");

    for (const { slug, sections } of SITE_PAGES) {
      const link = screen
        .getAllByRole("link")
        .find((each) => each.getAttribute("href")?.endsWith(`/design-system/${slug}`));
      expect(link).toHaveTextContent(`${sections.length} sections`);
    }
  });
});
