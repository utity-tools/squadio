import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { Swap } from "./choice-sides";
import { DecisionDialog, type DecisionDialogProps } from "./decision-dialog";
import { FoldedChecks } from "./folded-checks";
import { StaysAndChanges } from "./stays-and-changes";

// The design system's D-03 and D-04: the pieces both choices and the unchoice are drawn with.
// Synthetic data only.

const nbsp = (text: string | null | undefined) => text?.replace(/\s/g, " ");

describe("Swap", () => {
  it("shows the side that leaves and the one that enters, each with its margin and status", () => {
    renderWithIntl(
      <Swap
        leaving={{
          name: "Plan B · revisión 1",
          margin: { netMarginCents: 2_940_000, netMarginBasisPoints: 2450, status: "amber" },
        }}
        entering={{
          name: "Plan A",
          margin: { netMarginCents: 3_800_000, netMarginBasisPoints: 3170, status: "green" },
        }}
      />,
    );
    const leaving = screen.getByText("Deja de ser la elegida").parentElement!;
    expect(nbsp(leaving.textContent)).toBe(
      "Deja de ser la elegidaPlan B · revisión 129.400 € · 24,5 %Bajo objetivo",
    );
    const entering = screen.getByText("Pasa a ser la elegida").parentElement!;
    expect(nbsp(entering.textContent)).toBe(
      "Pasa a ser la elegidaPlan A38.000 € · 31,7 %En objetivo",
    );
    // The figure and its % never wrap apart.
    expect(within(entering).getByText(/38\.000/)).toHaveClass("whitespace-nowrap");
  });

  it("shows only the side that enters on the project's first choice", () => {
    renderWithIntl(
      <Swap
        leaving={null}
        entering={{
          name: "Plan A",
          margin: {
            netMarginCents: 100_000,
            netMarginBasisPoints: { state: "notApplicable", reason: "noRevenue" },
            status: null,
          },
        }}
      />,
      { locale: "en" },
    );
    expect(screen.queryByText("Stops being the chosen one")).toBeNull();
    expect(nbsp(screen.getByText("Becomes the chosen one").parentElement!.textContent)).toBe(
      "Becomes the chosen onePlan A€1,000 · % not applicable",
    );
  });

  it("says why a margin has no figure, and gives it no status", () => {
    renderWithIntl(
      <Swap
        leaving={null}
        entering={{
          name: "Plan A",
          margin: {
            netMarginCents: {
              state: "undetermined",
              missing: { categories: [], rates: "cost", price: true, period: false },
            },
            netMarginBasisPoints: {
              state: "undetermined",
              missing: { categories: [], rates: "cost", price: true, period: false },
            },
            status: null,
          },
        }}
      />,
    );
    const entering = screen.getByText("Pasa a ser la elegida").parentElement!;
    expect(entering).toHaveTextContent("Pendiente");
    expect(entering).not.toHaveTextContent("€");
  });

  it("says a side's margin is on its way, or could not be read", () => {
    renderWithIntl(
      <Swap
        leaving={{ name: "Plan B", margin: "loading" }}
        entering={{ name: "Plan A", margin: "failed" }}
      />,
    );
    expect(screen.getByText("Leyendo su margen…")).toBeTruthy();
    expect(screen.getByText("No se ha podido leer su margen.")).toBeTruthy();
  });
});

describe("FoldedChecks", () => {
  it("keeps what changed open and folds what did not into one line", async () => {
    renderWithIntl(
      <FoldedChecks
        found={[{ tone: "warn", area: "Carga", lines: ["Marc pasa del 100 % en 2 semanas."] }]}
        same={["Equipo", "Tarifas"]}
      />,
    );
    expect(screen.getByText("Marc pasa del 100 % en 2 semanas.")).toBeVisible();
    const fold = screen.getByText("2 sin cambios");
    expect(screen.getByText("Tarifas")).not.toBeVisible();
    await userEvent.setup().click(fold);
    expect(screen.getByText("Tarifas")).toBeVisible();
    await expectNoAxeViolations();
  });

  it("counts every check when nothing changed", () => {
    renderWithIntl(<FoldedChecks found={[]} same={["Equipo"]} />, { locale: "en" });
    expect(screen.getByText("1 check, unchanged")).toBeTruthy();
  });
});

describe("StaysAndChanges", () => {
  it("says in rows what stays and what changes", () => {
    renderWithIntl(
      <StaysAndChanges
        rows={[
          ["kept", "Su revisión."],
          ["changes", "El equipo vuelve a poder editarse."],
        ]}
      />,
    );
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Se conservaSu revisión.",
      "CambiaEl equipo vuelve a poder editarse.",
    ]);
  });

  it("says what a person gains, loses and keeps", () => {
    renderWithIntl(
      <StaysAndChanges
        rows={[
          ["gains", "Tarifas."],
          ["loses", "El acceso."],
          ["keeps", "Su cuenta."],
        ]}
      />,
      { locale: "en" },
    );
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "GainsTarifas.",
      "LosesEl acceso.",
      "KeepsSu cuenta.",
    ]);
  });

  it("says what a delete takes", () => {
    renderWithIntl(<StaysAndChanges rows={[["deletes", "4 proyectos."]]} />);
    expect(screen.getByRole("listitem")).toHaveTextContent("Se borra4 proyectos.");
  });

  it("says what a role will see and can or cannot do, before it is accepted", () => {
    const rows = [
      ["sees", "Los proyectos."],
      ["can", "Editar."],
      ["cannot", "Editar."],
    ] as const;
    const { unmount } = renderWithIntl(<StaysAndChanges rows={rows} />);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "VerásLos proyectos.",
      "PodrásEditar.",
      "No podrásEditar.",
    ]);
    unmount();

    renderWithIntl(<StaysAndChanges rows={rows} />, { locale: "en" });
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "You'll seeLos proyectos.",
      "You canEditar.",
      "You can'tEditar.",
    ]);
  });

  it("says what is safe and what is lost when saving stops", () => {
    const rows = [
      ["safe", "Todo lo guardado."],
      ["lost", "Un cambio."],
    ] as const;
    const { unmount } = renderWithIntl(<StaysAndChanges rows={rows} />);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "A salvoTodo lo guardado.",
      "Se pierdeUn cambio.",
    ]);
    unmount();

    renderWithIntl(<StaysAndChanges rows={rows} />, { locale: "en" });
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "SafeTodo lo guardado.",
      "LostUn cambio.",
    ]);
  });
});

function Harness(overrides: Partial<DecisionDialogProps> & { onConfirm?: () => void }) {
  const [open, setOpen] = useState(false);
  const { onConfirm = () => {}, ...rest } = overrides;
  return (
    <DecisionDialog
      open={open}
      onOpenChange={setOpen}
      busy={false}
      trigger={<Button>Elegir</Button>}
      title="¿Elegir Plan A?"
      description="Será el equipo con el que os comprometéis."
      refusal={null}
      confirm={{ label: "Elegir escenario", busyLabel: "Eligiendo…", ready: true, onConfirm }}
      cancelLabel="Cancelar"
      closeLabel="Cerrar"
      {...rest}
    />
  );
}

describe("DecisionDialog", () => {
  it("asks, says what it does and confirms with its verb", async () => {
    const onConfirm = vi.fn();
    renderWithIntl(<Harness onConfirm={onConfirm} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Elegir" }));
    const dialog = screen.getByRole("dialog", { name: "¿Elegir Plan A?" });
    expect(dialog).toHaveAccessibleDescription("Será el equipo con el que os comprometéis.");
    await user.click(within(dialog).getByRole("button", { name: "Elegir escenario" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await expectNoAxeViolations();
  });

  it("cannot be closed or confirmed again while the decision is on its way", async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    renderWithIntl(
      <DecisionDialog
        open
        onOpenChange={onOpenChange}
        busy
        trigger={<Button>Elegir</Button>}
        title="¿Elegir Plan A?"
        description="Será el equipo."
        refusal={null}
        confirm={{ label: "Elegir", busyLabel: "Eligiendo…", ready: true, onConfirm }}
        cancelLabel="Cancelar"
        closeLabel="Cerrar"
      />,
    );
    const user = userEvent.setup();
    const busy = screen.getByRole("button", { name: "Eligiendo…" });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-busy", "true");
    await user.click(busy);
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await user.keyboard("{Escape}");
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("starts on Cancel and confirms in red when the decision is a danger", async () => {
    renderWithIntl(<Harness danger />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Elegir" }));
    const dialog = within(screen.getByRole("alertdialog", { name: "¿Elegir Plan A?" }));
    expect(dialog.getByRole("button", { name: "Cancelar" })).toHaveFocus();
    expect(dialog.getByRole("button", { name: "Elegir escenario" })).toHaveAttribute(
      "data-variant",
      "destructive",
    );
  });

  it("starts on the field it is given, rather than on Cancel", async () => {
    function WithField() {
      const field = useRef<HTMLInputElement>(null);
      return (
        <Harness danger initialFocus={field}>
          <input ref={field} aria-label="Nombre" />
        </Harness>
      );
    }
    renderWithIntl(<WithField />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Elegir" }));
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveFocus();
  });

  it("is not closed by a click outside when the decision is a danger", async () => {
    const user = userEvent.setup();
    renderWithIntl(<Harness danger />);
    await user.click(screen.getByRole("button", { name: "Elegir" }));
    // Radix closes a dialog on a pointer down outside it, once it has started listening.
    await new Promise((resolve) => setTimeout(resolve, 0));
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("says a refusal inside, and only closes when there is nothing to confirm", async () => {
    renderWithIntl(
      <Harness
        confirm={null}
        refusal={{ title: "No se ha podido elegir", message: "Recarga la página.", attempt: 1 }}
      />,
    );
    await userEvent.setup().click(screen.getByRole("button", { name: "Elegir" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("alert")).toHaveTextContent("No se ha podido elegirRecarga la página.");
    expect(dialog.getByRole("button", { name: "Cerrar" })).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Cancelar" })).toBeNull();
  });
});
