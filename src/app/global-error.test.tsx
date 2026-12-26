import { readFileSync } from "node:fs";
import path from "node:path";

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { STYLES } from "@/components/shell/last-resort-styles";
import { expectNoAxeViolations } from "@/test/axe";

import en from "../../messages/en.json";
import es from "../../messages/es.json";
import lastEn from "../../messages/last-resort/en.json";
import lastEs from "../../messages/last-resort/es.json";
import GlobalError from "./global-error";

// When the root layout itself fails there is no locale, no messages and no stylesheet: this page
// draws its own document with what it carries (audit of 2026-12-11, R-02).

type Shown = { at?: string; error?: unknown; retry?: () => void };

/** It replaces the whole document, as Next.js mounts it. */
function show({ at = "/", error = new Error("down"), retry = () => {} }: Shown = {}) {
  window.history.replaceState(null, "", at);
  return render(<GlobalError error={error} retry={retry} />, {
    container: document as unknown as HTMLElement,
    baseElement: document.documentElement,
  });
}

afterEach(() => {
  document.cookie = "squadio-theme=; path=/; max-age=0";
});

describe("GlobalError", () => {
  it.each([
    { at: "/projects", lang: "es", words: lastEs, home: "/" },
    { at: "/en/projects", lang: "en", words: lastEn, home: "/en" },
    { at: "/en", lang: "en", words: lastEn, home: "/en" },
    { at: "/entrar", lang: "es", words: lastEs, home: "/" },
  ])("speaks the language of $at", ({ at, lang, words, home }) => {
    show({ at });

    expect(document.documentElement).toHaveAttribute("lang", lang);
    expect(screen.getByRole("heading", { level: 1, name: words.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: words.toStart })).toHaveAttribute("href", home);
    expect(document.title).toBe(`${words.title} · Squadio`);
  });

  it("tries again on request", async () => {
    const retry = vi.fn();
    show({ retry });

    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));

    expect(retry).toHaveBeenCalledOnce();
  });

  it("gives the failure's reference, never its details", () => {
    show({ error: Object.assign(new Error("secret detail"), { digest: "1234567890" }) });

    expect(screen.getByText("1234567890")).toBeInTheDocument();
    expect(screen.queryByText(/secret detail/)).not.toBeInTheDocument();
  });

  it.each(["light", "dark"])("keeps the reader's %s theme", (theme) => {
    document.cookie = `squadio-theme=${theme}; path=/`;
    show();

    expect(document.documentElement).toHaveAttribute("data-theme", theme);
  });

  it("follows the system without a choice, from its styles alone", () => {
    show();

    expect(document.documentElement).not.toHaveAttribute("data-theme");
    expect(STYLES).toContain("prefers-color-scheme: dark");
  });

  it("can be drawn on the server, which knows neither the address nor the cookie", () => {
    expect(renderToString(<GlobalError error={new Error("down")} retry={() => {}} />)).toContain(
      lastEs.title,
    );
  });

  it("has no accessibility violations", async () => {
    show();

    await expectNoAxeViolations();
  });
});

describe("what the last resort carries", () => {
  it.each([
    ["Spanish", lastEs, es],
    ["English", lastEn, en],
  ])("says the same words as the app's error page in %s", (_, last, app) => {
    const { retry, toStart, reference } = app.ErrorPage;
    expect(last).toEqual({ ...app.PageError, retry, toStart, reference });
  });

  it("has the app's colours, in both themes", () => {
    const css = readFileSync(path.join(__dirname, "globals.css"), "utf8");
    const [light = "", dark = ""] = css.split(':root[data-theme="dark"],');
    const [ownLight = "", ownDark = ""] = STYLES.split("@media");
    const tokens = (source: string) =>
      Object.fromEntries(
        [...source.matchAll(/--([\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]),
      );

    expect(tokens(ownLight)).toHaveProperty("background");
    expect(tokens(light)).toMatchObject(tokens(ownLight));
    expect(tokens(dark)).toMatchObject(tokens(ownDark));
    // What the dark theme changes in the app, it changes here too.
    const changed = Object.keys(tokens(ownLight)).filter(
      (name) => tokens(dark)[name] !== undefined && tokens(dark)[name] !== tokens(light)[name],
    );
    expect(changed).toContain("background");
    expect(Object.keys(tokens(ownDark))).toEqual(expect.arrayContaining(changed));
  });
});
