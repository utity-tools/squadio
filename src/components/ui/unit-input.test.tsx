import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { Field } from "./field";
import { UnitInput } from "./unit-input";

// A figure's field, with what it is in at its end (/design-system, A-01 to A-03).

describe("UnitInput", () => {
  it("shows its unit and is named by its label alone, which tells the unit already", async () => {
    renderWithIntl(
      <Field label="Salary" error="Type an amount">
        {(control) => <UnitInput {...control} unit="€" name="salary" defaultValue="42" />}
      </Field>,
    );
    const input = screen.getByRole("textbox", { name: "Salary" });

    expect(input).toHaveValue("42");
    expect(input).toHaveAttribute("inputmode", "decimal");
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("Type an amount");
    expect(screen.getByText("€")).toHaveAttribute("aria-hidden", "true");
    await expectNoAxeViolations();
  });
});
