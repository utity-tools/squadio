import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { focusFirst } from "./focus";

// After a decision the focus goes to where the page says it: the first target that can take it.

describe("focusFirst", () => {
  it("focuses the first element that can take the focus, skipping the hidden ones", () => {
    render(
      <>
        <div hidden>
          <div id="box" tabIndex={-1} data-testid="old" />
        </div>
        <div id="box" tabIndex={-1} data-testid="shown" />
        <h1 id="name" tabIndex={-1}>
          Plan A
        </h1>
      </>,
    );

    expect(focusFirst(["box", "name"])).toBe(true);
    expect(screen.getByTestId("shown")).toHaveFocus();
  });

  it("falls back on the next id, and says when none took it", () => {
    render(
      <h1 id="name" tabIndex={-1}>
        Plan A
      </h1>,
    );

    expect(focusFirst(["box", "name"])).toBe(true);
    expect(screen.getByRole("heading")).toHaveFocus();
    expect(focusFirst(["box"])).toBe(false);
  });
});
