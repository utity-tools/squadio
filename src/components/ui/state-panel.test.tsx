import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

import { SCENES, Scene } from "./scene";
import { StatePanel } from "./state-panel";

// S-01 and S-02: a place that is missing, failed or empty. The picture is decoration, never people
// (ADR 0014), so the words say it all.

describe("Scene", () => {
  it.each(SCENES)("draws %s, out of the accessibility tree", (name) => {
    const { container } = render(<Scene name={name} />);

    const scene = container.querySelector(`[data-scene="${name}"]`);
    expect(scene).toHaveAttribute("aria-hidden", "true");
    expect(scene).not.toBeEmptyDOMElement();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("StatePanel", () => {
  it.each([1, 2, 3] as const)("names the state in a heading of level %s", (level) => {
    render(<StatePanel scene="projects" level={level} titleId="t" title="None yet" />);

    expect(screen.getByRole("heading", { level, name: "None yet" })).toHaveAttribute("id", "t");
  });

  it("takes no heading where its place has none", () => {
    render(<StatePanel scene="done" title="Nothing to decide" />);

    expect(screen.getByText("Nothing to decide")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("says the code before the title, and what to do after it", () => {
    render(
      <StatePanel
        scene="missing"
        level={1}
        code="Error 404"
        title="Not found"
        text="Check the address."
        actions={<button type="button">Back</button>}
        note={<div>Reference 1</div>}
      />,
    );
    const order = [
      screen.getByText("Error 404"),
      screen.getByRole("heading"),
      screen.getByText("Check the address."),
      screen.getByRole("button"),
      screen.getByText("Reference 1"),
    ];

    for (const [at, each] of order.slice(1).entries()) {
      expect(
        order[at]!.compareDocumentPosition(each) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("has a frame of its own, or its place's", () => {
    const { container, rerender } = render(<StatePanel scene="team" title="Empty" />);
    const panel = () => container.querySelector("[data-slot=state-panel]");
    expect(panel()).toHaveClass("border", "rounded-xl");

    rerender(<StatePanel scene="team" title="Empty" framed={false} className="rounded-b-xl" />);
    expect(panel()).not.toHaveClass("border");
    expect(panel()).toHaveClass("rounded-b-xl");
  });

  it("has no accessibility violations", async () => {
    render(<StatePanel scene="search" level={2} title="Nobody matches" text="Try another." />);

    await expectNoAxeViolations();
  });
});
