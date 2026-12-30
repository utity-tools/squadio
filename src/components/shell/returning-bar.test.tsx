import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReturningBar } from "./returning-bar";

// ADR 0020 (2026-12-30): the page's bar leaves as the reader goes down and comes back as soon as
// they go up. Where it is drawn is for the browser: tests/e2e/comparing.spec.ts.

/** How far down the page starts, and how long it is. */
const START = 60;
const PAGE = 3000;
const BAR = 80;

let resized: () => void = () => {};

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(tell: () => void) {
        resized = tell;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("innerHeight", 800);
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(PAGE);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(BAR);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, START - window.scrollY, 375, PAGE),
  );
  vi.stubGlobal("scrollY", 0);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function scrollTo(...places: number[]) {
  for (const place of places) {
    vi.stubGlobal("scrollY", place);
    fireEvent.scroll(window);
  }
}

function renderBar() {
  render(
    <ReturningBar bar={<a href="#project">Customer portal</a>}>
      <button type="button">Cambios</button>
    </ReturningBar>,
  );
  const page = screen.getByText("Cambios").parentElement!;
  return { page, isBack: () => page.hasAttribute("data-bar") };
}

describe("ReturningBar", () => {
  it("leaves going down and comes back going up, however far down", () => {
    const { isBack } = renderBar();
    scrollTo(400, 900);
    expect(isBack()).toBe(false);

    scrollTo(860);
    expect(isBack()).toBe(true);

    scrollTo(1000);
    expect(isBack()).toBe(false);
  });

  it("adds up a slow scroll, and ignores a finger that trembles", () => {
    const { isBack } = renderBar();
    scrollTo(900, 897, 899, 896);
    expect(isBack()).toBe(false);

    scrollTo(893, 890);
    expect(isBack()).toBe(true);
  });

  it("is in its own place at the top of the page", () => {
    const { isBack } = renderBar();
    scrollTo(900, 500);
    expect(isBack()).toBe(true);

    scrollTo(START - 10);
    expect(isBack()).toBe(false);
  });

  it("does not take the bounce at the page's end for going up", () => {
    const { isBack } = renderBar();
    const end = PAGE - 800;
    scrollTo(end, end + 60, end + 10, end);
    expect(isBack()).toBe(false);
  });

  it("comes back when the keyboard reaches it", () => {
    const { isBack } = renderBar();
    scrollTo(900);

    act(() => screen.getByRole("link").focus());

    expect(isBack()).toBe(true);
  });

  it("tells its height to what sticks under it", () => {
    const { page } = renderBar();
    act(() => resized());
    expect(page.style.getPropertyValue("--bar-height")).toBe(`${BAR}px`);
  });
});
