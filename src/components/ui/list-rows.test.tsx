import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

import { ListRow, ListRows, RowGrid } from "./list-rows";

describe("ListRows", () => {
  it("is a list to every browser, Safari included, with its name", async () => {
    render(
      <ListRows aria-label="Projects">
        <ListRow>One</ListRow>
        <ListRow>Two</ListRow>
      </ListRows>,
    );
    const list = screen.getByRole("list", { name: "Projects" });
    // Written out: Tailwind removes list-style, and Safari then drops the list's semantics.
    expect(list).toHaveAttribute("role", "list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    await expectNoAxeViolations();
  });

  it("can be in order", () => {
    render(
      <ListRows as="ol">
        <ListRow aria-current="step">First</ListRow>
      </ListRows>,
    );
    expect(screen.getByRole("list").tagName).toBe("OL");
    expect(screen.getByRole("listitem")).toHaveAttribute("aria-current", "step");
  });
});

describe("RowGrid", () => {
  it("holds what is inside a row that is an item already", () => {
    render(
      <ListRows>
        <li>
          <RowGrid className="grid-cols-2">
            <span>Name</span>
          </RowGrid>
        </li>
      </ListRows>,
    );
    expect(screen.getByText("Name").parentElement).toHaveAttribute("data-slot", "list-row");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});
