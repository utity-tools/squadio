import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { DangerZone, type DeleteAction } from "./danger-zone";

const ok: DeleteAction = async () => ({ error: null });
const NAME = "Synthetic Consulting";
const COUNTS = { projects: 4, scenarios: 9, people: 14, categories: 3, otherMembers: 2 };

describe("DangerZone", () => {
  it("offers deleting the organization only to an account that has one", () => {
    const { unmount } = renderWithIntl(
      <DangerZone
        organizationName={NAME}
        counts={COUNTS}
        deleteOrganization={ok}
        deleteAccount={ok}
      />,
    );
    expect(screen.getByRole("button", { name: "Borrar la organización…" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Borrar tu cuenta…" })).toBeVisible();

    unmount();
    renderWithIntl(
      <DangerZone
        organizationName={null}
        counts={null}
        deleteOrganization={ok}
        deleteAccount={ok}
      />,
    );
    expect(screen.queryByRole("button", { name: "Borrar la organización…" })).toBeNull();
    expect(screen.getByRole("button", { name: "Borrar tu cuenta…" })).toBeVisible();
  });

  it("outlines in red the box, its title and the buttons that open each window", () => {
    renderWithIntl(
      <DangerZone
        organizationName={NAME}
        counts={COUNTS}
        deleteOrganization={ok}
        deleteAccount={ok}
      />,
    );

    expect(screen.getByRole("heading", { level: 2, name: "Borrar" })).toHaveClass(
      "text-status-bad-text",
    );
    for (const name of ["Borrar la organización", "Borrar tu cuenta"]) {
      expect(screen.getByRole("heading", { level: 3, name })).toBeVisible();
      expect(screen.getByRole("button", { name: `${name}…` })).toHaveAttribute(
        "data-variant",
        "danger",
      );
    }
  });

  it("deletes the organization only once its name is typed, starting on the name", async () => {
    const user = userEvent.setup();
    const deleteOrganization = vi.fn<DeleteAction>(ok);
    renderWithIntl(
      <DangerZone
        organizationName={NAME}
        counts={COUNTS}
        deleteOrganization={deleteOrganization}
        deleteAccount={ok}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Borrar la organización…" }));
    const name = screen.getByRole("textbox", { name: `Escribe «${NAME}» para confirmar` });
    expect(name).toHaveFocus();

    const confirm = screen.getByRole("button", { name: "Borrar la organización" });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    expect(confirm).toHaveAccessibleDescription(`Escribe «${NAME}» para confirmar`);
    await user.click(confirm);
    expect(deleteOrganization).not.toHaveBeenCalled();

    await user.type(name, "Synthetic{Enter}");
    expect(deleteOrganization).not.toHaveBeenCalled();

    await user.clear(name);
    await user.type(name, NAME);
    expect(confirm).toHaveAttribute("aria-disabled", "false");
    await user.click(confirm);
    expect(deleteOrganization).toHaveBeenCalledOnce();
  });

  it("says what deleting the organization takes, with its counts", async () => {
    renderWithIntl(
      <DangerZone
        organizationName={NAME}
        counts={COUNTS}
        deleteOrganization={ok}
        deleteAccount={ok}
      />,
    );
    await userEvent.setup().click(screen.getByRole("button", { name: "Borrar la organización…" }));

    const dialog = screen.getByRole("alertdialog", { name: `¿Borrar ${NAME}?` });
    expect(dialog).toHaveAccessibleDescription("No se puede deshacer.");
    expect(
      within(dialog)
        .getAllByRole("listitem")
        .map((row) => row.textContent),
    ).toEqual([
      "Se borra4 proyectos, 9 escenarios y sus revisiones.",
      "Se borra14 personas, 3 categorías y sus costes.",
      "Se borraEl acceso de 2 miembros más.",
      "ConservaTu cuenta y tus otras organizaciones.",
    ]);
  });

  it("says everything goes, without figures, when the counts could not be read", async () => {
    renderWithIntl(
      <DangerZone
        organizationName={NAME}
        counts={null}
        deleteOrganization={ok}
        deleteAccount={ok}
      />,
      { locale: "en" },
    );
    await userEvent.setup().click(screen.getByRole("button", { name: "Delete the organization…" }));

    const dialog = screen.getByRole("alertdialog", { name: `Delete ${NAME}?` });
    expect(
      within(dialog)
        .getAllByRole("listitem")
        .map((row) => row.textContent),
    ).toEqual([
      "DeletesAll its projects, scenarios, people, categories and costs.",
      "KeepsYour account and your other organizations.",
    ]);
  });

  it("says inside the window why the organization was not deleted, and stays open", async () => {
    const user = userEvent.setup();
    const deleteOrganization = vi.fn<DeleteAction>(async () => ({ error: "failed" }));
    renderWithIntl(
      <DangerZone
        organizationName={NAME}
        counts={COUNTS}
        deleteOrganization={deleteOrganization}
        deleteAccount={ok}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Borrar la organización…" }));
    await user.type(screen.getByRole("textbox"), `${NAME}{Enter}`);
    expect(deleteOrganization).toHaveBeenCalledOnce();
    const dialog = screen.getByRole("alertdialog", { name: `¿Borrar ${NAME}?` });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "No se ha borrado la organizaciónNo se ha podido borrar. Vuelve a intentarlo.",
    );
  });

  it("takes the name with its accents composed apart, as another keyboard may type them", async () => {
    const user = userEvent.setup();
    const deleteOrganization = vi.fn<DeleteAction>(ok);
    const name = "Consultoría Pérez";
    renderWithIntl(
      <DangerZone
        organizationName={name}
        counts={COUNTS}
        deleteOrganization={deleteOrganization}
        deleteAccount={ok}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Borrar la organización…" }));
    await user.type(screen.getByRole("textbox"), `${name.normalize("NFD")}{Enter}`);
    expect(deleteOrganization).toHaveBeenCalledOnce();
  });

  it("starts the account's window on Cancel, and says why a delete failed", async () => {
    const user = userEvent.setup();
    const deleteAccount = vi.fn<DeleteAction>(async () => ({ error: "failed" }));
    renderWithIntl(
      <DangerZone
        organizationName={null}
        counts={null}
        deleteOrganization={ok}
        deleteAccount={deleteAccount}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Borrar tu cuenta…" }));
    expect(screen.getByRole("alertdialog", { name: "¿Borrar tu cuenta?" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Borrar mi cuenta" }));
    expect(deleteAccount).toHaveBeenCalledOnce();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido borrar. Vuelve a intentarlo.",
    );
  });

  it("sends the page's locale with the account's delete, so the action can lead to the landing", async () => {
    const user = userEvent.setup();
    const deleteAccount = vi.fn<DeleteAction>(ok);
    renderWithIntl(
      <DangerZone
        organizationName={null}
        counts={null}
        deleteOrganization={ok}
        deleteAccount={deleteAccount}
      />,
      { locale: "en" },
    );

    await user.click(screen.getByRole("button", { name: "Delete your account…" }));
    await user.click(screen.getByRole("button", { name: "Delete my account" }));
    const form = deleteAccount.mock.calls[0]?.[1];
    expect(form?.get("locale")).toBe("en");
  });

  it("closes with Cancel and forgets the typed name", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <DangerZone
        organizationName={NAME}
        counts={COUNTS}
        deleteOrganization={ok}
        deleteAccount={ok}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Borrar la organización…" }));
    await user.type(screen.getByRole("textbox"), NAME);
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Borrar la organización…" }));
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("has no detectable accessibility violations, closed or with a window open", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <DangerZone
        organizationName={NAME}
        counts={COUNTS}
        deleteOrganization={ok}
        deleteAccount={ok}
      />,
    );
    await expectNoAxeViolations();

    await user.click(screen.getByRole("button", { name: "Borrar la organización…" }));
    await expectNoAxeViolations();
  });
});
