import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Select } from "./select";

describe("Select", () => {
  it("is the browser's select, with every prop it is given", async () => {
    const onChange = vi.fn();
    render(
      <Select aria-label="Category" name="category" aria-invalid onChange={onChange}>
        <option value="a">Senior</option>
        <option value="b">Junior</option>
      </Select>,
    );
    const select = screen.getByRole("combobox", { name: "Category" });

    await userEvent.selectOptions(select, "b");

    expect(select).toHaveValue("b");
    expect(select).toHaveAttribute("name", "category");
    expect(select).toBeInvalid();
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("takes its place with its class, and is 32 px in a toolbar", () => {
    render(
      <Select aria-label="Category" size="sm" className="flex-1">
        <option>Senior</option>
      </Select>,
    );
    const select = screen.getByRole("combobox", { name: "Category" });

    expect(select.parentElement).toHaveClass("flex-1");
    expect(select).toHaveClass("h-8");
    expect(select).not.toHaveClass("h-9");
  });
});
