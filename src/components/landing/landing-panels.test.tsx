import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { landingScenes } from "@/lib/landing/scenes";
import { renderWithIntl } from "@/test/render";

import {
  ACCESS_VIEWS,
  AccessPanel,
  ComparePanel,
  TeamPanel,
  TimelinePanel,
  nextView,
} from "./landing-panels";

// The landing's product panels with reduced motion on: each shows its end state at once
// (ADR 0018), with the figures the engine gives the demo's Plan A and each scene's change.

const scenes = landingScenes();

beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("reduce"),
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    })),
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

describe("TeamPanel", () => {
  it("adds the junior from the bench and says how the margin moves", async () => {
    renderWithIntl(<TeamPanel scenes={scenes} />);

    expect(
      await screen.findByText(/añadido al 100 % · el margen pasa de/, undefined, { timeout: 2000 }),
    ).toHaveTextContent(
      new RegExp(`^${scenes.added.person} añadido al 100 % · el margen pasa de 31,7\\s% a \\d`),
    );
  });
});

describe("TimelinePanel", () => {
  it("is named by its end: one more week, same price, less margin", () => {
    renderWithIntl(<TimelinePanel scenes={scenes} />);

    expect(
      screen.getByRole("img", {
        name: /^Calendario de Customer portal: una semana más, del 29 sept al 6 oct, al mismo precio\. El margen neto pasa de 63\.356\s€ a \d/,
      }),
    ).toBeInTheDocument();
  });
});

describe("ComparePanel", () => {
  it("names both plans' margins and the one chosen", () => {
    renderWithIntl(<ComparePanel scenes={scenes} />);

    expect(
      screen.getByRole("img", {
        name: /^Plan A: margen neto 63\.356\s€, 31,7\s%\. Plan B: margen neto .+\. Elegido: Plan B\.$/,
      }),
    ).toBeInTheDocument();
  });
});

describe("AccessPanel", () => {
  function render() {
    renderWithIntl(<AccessPanel scenes={scenes} />);
    return within(screen.getByRole("tablist", { name: "Qué ve cada uno" }));
  }

  it("opens with rates: every category's cost and the totals", () => {
    const tabs = render();

    expect(tabs.getByRole("tab", { name: "Con tarifas" })).toHaveAttribute("aria-selected", "true");
    const panel = within(screen.getByRole("tabpanel", { name: "Con tarifas" }));
    expect(panel.getAllByRole("row")).toHaveLength(5);
    expect(panel.queryByText("Pendiente")).toBeNull();
  });

  it("moves between the views with the arrow keys, Home and End, one tab in the tab order", async () => {
    const tabs = render();
    const rates = tabs.getByRole("tab", { name: "Con tarifas" });
    expect(tabs.getAllByRole("tab").filter((tab) => tab.tabIndex === 0)).toEqual([rates]);

    await userEvent.click(rates);
    await userEvent.keyboard("{ArrowRight}");
    expect(tabs.getByRole("tab", { name: "Sin tarifas" })).toHaveFocus();
    expect(tabs.getByRole("tab", { name: "Sin tarifas" })).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{End}");
    expect(tabs.getByRole("tab", { name: "Falta una tarifa" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(rates).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(tabs.getByRole("tab", { name: "Falta una tarifa" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(rates).toHaveFocus();
  });

  it("without rates hides every cost and the margin", async () => {
    const tabs = render();

    await userEvent.click(tabs.getByRole("tab", { name: "Sin tarifas" }));

    const panel = within(screen.getByRole("tabpanel", { name: "Sin tarifas" }));
    expect(panel.getAllByRole("img", { name: "Oculto" })).toHaveLength(4);
    expect(panel.queryByText(/€/)).toBeNull();
    expect(panel.getByText(/Los costes y el margen no llegan a tu navegador/)).toBeVisible();
  });

  it("with a rate missing leaves DevOps and the totals pending, never zero", async () => {
    const tabs = render();

    await userEvent.click(tabs.getByRole("tab", { name: "Falta una tarifa" }));

    const panel = within(screen.getByRole("tabpanel", { name: "Falta una tarifa" }));
    expect(panel.getByRole("row", { name: /DevOps Engineer/ })).toHaveTextContent("Pendiente");
    expect(panel.getByRole("row", { name: /Project Manager/ })).toHaveTextContent("€");
    expect(panel.getAllByText("Pendiente")).toHaveLength(3);
  });
});

describe("nextView", () => {
  it("turns through the views, round", () => {
    expect(ACCESS_VIEWS.map(nextView)).toEqual(["hidden", "missing", "rates"]);
  });
});

describe("AccessPanel's own turns", () => {
  it("shows each view once, back to the first, and then stays (WCAG 2.2.2)", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      })),
    );
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(private readonly report: IntersectionObserverCallback) {}
        observe(target: Element) {
          this.report(
            [{ isIntersecting: true, target } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
        }
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      renderWithIntl(<AccessPanel scenes={scenes} />);
      const selected = () => screen.getByRole("tab", { selected: true });

      await act(() => vi.advanceTimersByTimeAsync(3200));
      expect(selected()).toHaveTextContent("Sin tarifas");
      await act(() => vi.advanceTimersByTimeAsync(3200 * 2));
      expect(selected()).toHaveTextContent("Con tarifas");
      await act(() => vi.advanceTimersByTimeAsync(3200));
      expect(selected()).toHaveTextContent("Con tarifas");
      await act(() => vi.advanceTimersByTimeAsync(3200 * 2));
      expect(selected()).toHaveTextContent("Con tarifas");
    } finally {
      vi.useRealTimers();
    }
  });
});
