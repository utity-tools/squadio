import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

import { Checkbox, Radio } from "./choice";

// The system's own boxes over the native controls: the keyboard and the forms stay the browser's.

describe("Checkbox", () => {
  it("is ticked by its label and by the space bar, and goes with its form", async () => {
    const user = userEvent.setup();
    render(
      <form aria-label="Form">
        <label>
          <Checkbox name="active" value="yes" /> Active
        </label>
      </form>,
    );
    const box = screen.getByRole("checkbox", { name: "Active" });

    await user.click(screen.getByText("Active"));
    expect(box).toBeChecked();
    expect(new FormData(screen.getByRole<HTMLFormElement>("form")).get("active")).toBe("yes");

    expect(box).toHaveFocus();
    await user.keyboard(" ");
    expect(box).not.toBeChecked();
  });

  it("gives its class to the box it draws, and the rest to the control", () => {
    render(<Checkbox aria-label="Active" disabled className="mt-0.5" />);

    const box = screen.getByRole("checkbox", { name: "Active" });
    expect(box).toBeDisabled();
    expect(box.parentElement).toHaveClass("mt-0.5");
    expect(box).not.toHaveClass("mt-0.5");
  });
});

describe("Radio", () => {
  it("moves with the arrows inside its group", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <fieldset>
        <legend>Role</legend>
        <label>
          <Radio name="role" value="member" defaultChecked /> Member
        </label>
        <label>
          <Radio name="role" value="viewer" onChange={onChange} /> Viewer
        </label>
      </fieldset>,
    );

    await user.tab();
    expect(screen.getByRole("radio", { name: "Member" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");

    expect(screen.getByRole("radio", { name: "Viewer" })).toBeChecked();
    expect(onChange).toHaveBeenCalledOnce();
    await expectNoAxeViolations();
  });
});
