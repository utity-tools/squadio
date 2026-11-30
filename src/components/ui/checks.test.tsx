import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

import { CheckIcon, Verdict } from "./checks";

// ADR 0017's checks pattern: the verdict a merge box opens with, and the icon of each of its lines.

describe("Verdict", () => {
  it("says the verdict in a live region, with its detail and its actions", async () => {
    render(
      <Verdict
        tone="warn"
        title="Ha cambiado 1 cosa"
        detail="La revisión conserva sus valores."
        detailId="detail"
        actions={<button type="button">Elegir</button>}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Ha cambiado 1 cosa");
    expect(screen.getByText("La revisión conserva sus valores.")).toHaveAttribute("id", "detail");
    expect(screen.getByRole("button", { name: "Elegir" })).toBeVisible();
    await expectNoAxeViolations();
  });

  it("keeps the same live region from loading to the answer", () => {
    const { rerender } = render(<Verdict tone={null} title="Cargando" />);
    const region = screen.getByRole("status");
    rerender(<Verdict tone="ok" title="Nada ha cambiado" />);
    expect(screen.getByRole("status")).toBe(region);
  });
});

describe("CheckIcon", () => {
  it.each(["ok", "warn", "bad"] as const)("hides the %s icon from screen readers", (tone) => {
    const { container } = render(<CheckIcon tone={tone} />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("svg")).toHaveClass(`text-status-${tone}`);
  });
});
