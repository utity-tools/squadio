import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/test/render";

import { type StartAction, StartOrganization } from "./start-organization";

// One form, as GitHub's «Create a new repository» (ADR 0017): the name, how to start, and one
// button whose words follow the choice.
const ok: StartAction = async () => ({ error: null });
const ways = () => screen.getByRole("group", { name: "¿Cómo quieres empezar?" });
const nameField = () => screen.getByRole("textbox", { name: "Nombre de la organización" });

describe("StartOrganization", () => {
  it("gives its button the whole width of a phone's column", () => {
    renderWithIntl(<StartOrganization canAdopt={false} action={ok} />);

    const button = screen.getByRole("button", { name: "Crear e importar" });
    expect(button).toHaveClass("w-full", "@min-[27.25rem]:w-auto");
    expect(button.closest(".\\@container")).not.toBeNull();
  });

  it("offers a spreadsheet, chosen and recommended, and an empty one", () => {
    renderWithIntl(<StartOrganization canAdopt={false} action={ok} />);
    expect(within(ways()).getAllByRole("radio")).toHaveLength(2);
    const spreadsheet = within(ways()).getByRole("radio", { name: "Desde una hoja de cálculo" });
    expect(spreadsheet).toBeChecked();
    expect(spreadsheet).toHaveAccessibleDescription(/^Recomendado/);
    expect(within(ways()).getByRole("radio", { name: "Vacía" })).not.toBeChecked();
  });

  it("offers the demo's copy only when there is one, and never as the default", () => {
    renderWithIntl(<StartOrganization canAdopt action={ok} />);
    expect(screen.getByRole("radio", { name: "Con tus cambios en la demo" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Desde una hoja de cálculo" })).toBeChecked();
  });

  it("has one button, whose words follow the choice, from the keyboard too", async () => {
    const user = userEvent.setup();
    renderWithIntl(<StartOrganization canAdopt action={ok} />);
    expect(screen.getByRole("button")).toHaveTextContent("Crear e importar");
    await user.click(screen.getByRole("radio", { name: "Vacía" }));
    expect(screen.getByRole("button")).toHaveTextContent("Crear organización");
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button")).toHaveTextContent("Crear con el ejemplo");
  });

  it("says what the template starts with, as the locale writes it", () => {
    const { unmount } = renderWithIntl(<StartOrganization canAdopt={false} action={ok} />);
    const values = (items: HTMLElement[]) =>
      items.map((item) => item.textContent?.replaceAll(/\s/g, " "));
    expect(values(screen.getAllByRole("listitem"))).toEqual([
      "1550 h netas al año",
      "40 h a la semana",
      "15 % de overhead",
      "10 % de buffer",
      "25 % de margen objetivo",
    ]);
    unmount();
    renderWithIntl(<StartOrganization canAdopt={false} action={ok} />, { locale: "en" });
    expect(values(screen.getAllByRole("listitem"))[0]).toBe("1,550 net hours a year");
  });

  it("needs a name, except for the demo's copy, which says the one it takes", async () => {
    const user = userEvent.setup();
    renderWithIntl(<StartOrganization canAdopt action={ok} />);
    expect(nameField()).toBeRequired();
    await user.click(screen.getByRole("radio", { name: "Con tus cambios en la demo" }));
    expect(nameField()).not.toBeRequired();
    expect(nameField()).toHaveAccessibleDescription(
      "Si lo dejas en blanco, se llamará «Ejemplo de Squadio».",
    );
  });

  it("sends the name, the way and the page's locale", async () => {
    const user = userEvent.setup();
    const action = vi.fn<StartAction>(ok);
    renderWithIntl(<StartOrganization canAdopt={false} action={action} />, { locale: "en" });
    await user.type(screen.getByRole("textbox"), "Synthetic Consulting");
    await user.click(screen.getByRole("radio", { name: "Empty" }));
    await user.click(screen.getByRole("button", { name: "Create organization" }));
    const sent = action.mock.calls[0]?.[1];
    expect(Object.fromEntries(sent ?? [])).toEqual({
      name: "Synthetic Consulting",
      way: "empty",
      locale: "en",
    });
  });

  it("sends the example's name in the page's language, for a copy left without one", async () => {
    const user = userEvent.setup();
    const action = vi.fn<StartAction>(ok);
    renderWithIntl(<StartOrganization canAdopt action={action} />, { locale: "en" });
    await user.click(screen.getByRole("radio", { name: "With your changes to the demo" }));
    await user.click(screen.getByRole("button"));
    expect(action.mock.calls[0]?.[1].get("exampleName")).toBe("Squadio example");
  });

  it("says why the name failed, tied to the field, and keeps what was typed and chosen", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <StartOrganization canAdopt={false} action={async () => ({ error: "too-long" })} />,
    );
    await user.type(nameField(), "Synthetic Consulting");
    await user.click(screen.getByRole("radio", { name: "Vacía" }));
    await user.click(screen.getByRole("button"));

    expect(await screen.findByRole("alert")).toHaveTextContent("Usa 100 caracteres como mucho.");
    expect(nameField()).toHaveAttribute("aria-invalid", "true");
    expect(nameField()).toHaveFocus();
    expect(nameField()).toHaveAccessibleDescription("Usa 100 caracteres como mucho.");
    expect(nameField()).toHaveValue("Synthetic Consulting");
    expect(screen.getByRole("radio", { name: "Vacía" })).toBeChecked();
  });

  it("says when the copy is gone, without marking the name wrong", async () => {
    const user = userEvent.setup();
    renderWithIntl(<StartOrganization canAdopt action={async () => ({ error: "no-copy" })} />);
    await user.click(screen.getByRole("radio", { name: "Con tus cambios en la demo" }));
    await user.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Ya no hay una copia de la demo/);
    expect(nameField()).not.toHaveAttribute("aria-invalid");
  });

  it("starts one at a time: while it works, the button does nothing", async () => {
    const user = userEvent.setup();
    const action = vi.fn<StartAction>(() => new Promise(() => {}));
    renderWithIntl(<StartOrganization canAdopt={false} action={action} />);
    await user.type(nameField(), "Synthetic Consulting");
    await user.click(screen.getByRole("button"));
    await waitFor(() =>
      expect(screen.getByRole("button")).toHaveAttribute("aria-disabled", "true"),
    );
    await user.click(screen.getByRole("button"));
    await user.type(nameField(), "{Enter}");
    expect(action).toHaveBeenCalledOnce();
  });
});
