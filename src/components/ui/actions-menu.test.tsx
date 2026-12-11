import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { ActionsMenu, ActionsMenuTrigger } from "./actions-menu";
import { DropdownMenuItem } from "./dropdown-menu";

// ADR 0019: one ⋯ for a thing's secondary actions, the same on every screen.

function Menu({ onDuplicate = () => {} }: { onDuplicate?: () => void }) {
  return (
    <ActionsMenu label="Acciones de Plan A">
      <DropdownMenuItem onSelect={onDuplicate}>Duplicar</DropdownMenuItem>
      <DropdownMenuItem>Renombrar</DropdownMenuItem>
    </ActionsMenu>
  );
}

describe("ActionsMenu", () => {
  it("names its ⋯ button after what it acts on, and hides the glyph", () => {
    render(<Menu />);

    const button = screen.getByRole("button", { name: "Acciones de Plan A" });
    expect(button).toHaveAttribute("type", "button");
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("opens with the keyboard on its first item, named like its button", async () => {
    const user = userEvent.setup();
    render(<Menu />);

    await user.tab();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("menu", { name: "Acciones de Plan A" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Duplicar" })).toHaveFocus();
  });

  it("runs an item and gives the focus back to its button", async () => {
    const user = userEvent.setup();
    const onDuplicate = vi.fn();
    render(<Menu onDuplicate={onDuplicate} />);

    await user.click(screen.getByRole("button", { name: "Acciones de Plan A" }));
    await user.click(screen.getByRole("menuitem", { name: "Duplicar" }));

    expect(onDuplicate).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Acciones de Plan A" })).toHaveFocus();
  });

  it("can be opened from outside", () => {
    function Controlled() {
      const [open, setOpen] = useState(true);
      return (
        <ActionsMenu label="Acciones de Plan A" open={open} onOpenChange={setOpen}>
          <DropdownMenuItem>Duplicar</DropdownMenuItem>
        </ActionsMenu>
      );
    }
    render(<Controlled />);

    expect(screen.getByRole("menu", { name: "Acciones de Plan A" })).toBeInTheDocument();
  });
});

describe("ActionsMenuTrigger", () => {
  it("passes its button's props on, for a menu laid out by its owner", () => {
    render(<ActionsMenuTrigger label="Acciones de Ana" tabIndex={-1} />);

    expect(screen.getByRole("button", { name: "Acciones de Ana" })).toHaveAttribute(
      "tabindex",
      "-1",
    );
  });
});
