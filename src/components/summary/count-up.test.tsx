import { readFileSync } from "node:fs";
import path from "node:path";

import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { COUNT, CountUp, eased } from "./count-up";

const euros = (cents: number) => `${Math.round(cents / 100)} €`;

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    matches: query.includes("reduce") && reduce,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CountUp", () => {
  it("counts for as long and on the same curve as the system's tokens", () => {
    const css = readFileSync(path.join(__dirname, "../../app/globals.css"), "utf8");
    expect(css).toContain(`--duration-count: ${COUNT.duration * 1000}ms;`);
    expect(css).toContain(`--motion-ease: cubic-bezier(${COUNT.ease.join(", ")});`);
  });

  it("follows the curve from start to end, fast first", () => {
    // Read from the browser's own cubic-bezier(0.2, 0.8, 0.2, 1) at these moments.
    const browser = { 0: 0, 0.1: 0.39669, 0.25: 0.76728, 0.5: 0.94608, 0.75: 0.99111, 1: 1 };
    for (const [time, progress] of Object.entries(browser)) {
      expect(eased(Number(time))).toBeCloseTo(progress, 4);
    }
  });

  it("starts at its value, as the server rendered it", () => {
    render(<CountUp value={120_000} format={euros} />);
    expect(screen.getByText("1200 €")).toBeInTheDocument();
  });

  it("counts to a new value", async () => {
    stubReducedMotion(false);
    const { container, rerender } = render(<CountUp value={120_000} format={euros} />);
    rerender(<CountUp value={240_000} format={euros} />);

    expect(container).toHaveTextContent("1200 €");
    const seen = new Set<string>();
    await waitFor(() => {
      seen.add(container.textContent);
      expect(container).toHaveTextContent("2400 €");
    });
    expect(seen.size).toBeGreaterThan(1);
  });

  it("goes on from the figure on screen when the value changes midway", async () => {
    stubReducedMotion(false);
    const { container, rerender } = render(<CountUp value={0} format={String} />);
    rerender(<CountUp value={1000} format={String} />);
    await waitFor(() => expect(Number(container.textContent)).toBeGreaterThan(300));

    const midway = Number(container.textContent);
    rerender(<CountUp value={2000} format={String} />);
    expect(Number(container.textContent)).toBeGreaterThanOrEqual(midway);
    const seen: number[] = [];
    await waitFor(() => {
      seen.push(Number(container.textContent));
      expect(container).toHaveTextContent("2000");
    });
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(midway);
  });

  it("swaps at once with reduced motion", async () => {
    stubReducedMotion(true);
    const { container, rerender } = render(<CountUp value={120_000} format={euros} />);
    rerender(<CountUp value={240_000} format={euros} />);
    await waitFor(() => expect(container).toHaveTextContent("2400 €"), { timeout: 50 });
  });
});
