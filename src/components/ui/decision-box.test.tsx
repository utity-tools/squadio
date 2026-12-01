import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

import { DECISION_TONES, DecisionBox, type DecisionTone } from "./decision-box";

// D-02: where a decision stands, why, and its next step, always in the same place.

const TONES: DecisionTone[] = ["draft", "alternative", "ready", "attention", "blocked", "chosen"];

describe("DecisionBox", () => {
  it.each(TONES)("says where it stands and why, in the %s tone", (tone) => {
    const { container } = render(
      <DecisionBox tone={tone} title="Ready to choose" detail="Everyone has a cost." />,
    );

    expect(screen.getByText("Ready to choose")).toBeInTheDocument();
    expect(screen.getByText("Everyone has a cost.")).toBeInTheDocument();
    const disc = container.querySelector("[data-slot=decision-disc]");
    expect(disc).toHaveClass(...DECISION_TONES[tone].disc.split(" "));
    // The words carry the state: the icon is decoration.
    expect(disc).toHaveAttribute("aria-hidden", "true");
    expect(disc?.querySelector("svg")).toBeInTheDocument();
  });

  it("has a tone of its own for each state", () => {
    expect(Object.keys(DECISION_TONES).sort()).toEqual([...TONES].sort());
    expect(new Set(Object.values(DECISION_TONES).map(({ disc }) => disc)).size).toBe(TONES.length);
  });

  it("puts its buttons after the texts, and what it holds at the end", () => {
    render(
      <DecisionBox
        tone="ready"
        title="Ready"
        detail="Why"
        actions={<button type="button">Choose</button>}
      >
        <p>What changes</p>
      </DecisionBox>,
    );
    const follows = (before: HTMLElement, after: HTMLElement) =>
      before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING;

    const choose = screen.getByRole("button", { name: "Choose" });
    expect(follows(screen.getByText("Why"), choose)).toBeTruthy();
    expect(follows(choose, screen.getByText("What changes"))).toBeTruthy();
  });

  it("leaves no empty foot without buttons", () => {
    const { container } = render(<DecisionBox tone="draft" title="Draft" detail="Why" />);

    expect(container.querySelector("[data-slot=decision-actions]")).toBeNull();
  });

  it("has no accessibility violations", async () => {
    render(
      <DecisionBox
        tone="blocked"
        title="It cannot be chosen yet"
        detail="A cost is missing."
        actions={<button type="button">Complete</button>}
      />,
    );

    await expectNoAxeViolations();
  });
});
