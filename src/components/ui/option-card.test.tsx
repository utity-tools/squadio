import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { OptionCard } from "./option-card";

// One option with a line of its own: the whole card picks it (/design-system, A-01).

describe("OptionCard", () => {
  it("is a radio named by its label and described by its hint", async () => {
    renderWithIntl(
      <OptionCard name="model" value="fixed" label="Fixed price" hint="One total amount" checked />,
    );

    const radio = screen.getByRole("radio", { name: "Fixed price" });
    expect(radio).toBeChecked();
    expect(radio).toHaveAccessibleDescription("One total amount");
    await expectNoAxeViolations();
  });

  it("is picked anywhere on the card", async () => {
    const onChange = vi.fn();
    renderWithIntl(
      <OptionCard
        name="model"
        label="Fixed price"
        hint="One total amount"
        checked={false}
        onChange={onChange}
      />,
    );
    await userEvent.click(screen.getByText("One total amount"));

    expect(onChange).toHaveBeenCalledOnce();
  });
});
