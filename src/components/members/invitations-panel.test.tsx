import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { NextIntlClientProvider } from "next-intl";

import { renderWithIntl } from "@/test/render";

import es from "../../../messages/es.json";

import {
  type InviteAction,
  type InvitationWithLink,
  InvitationsPanel,
  type RevokeAction,
} from "./invitations-panel";

const id = "0b5e0c1e-0000-4000-8000-000000000300";
const invitations: InvitationWithLink[] = [
  {
    id,
    email: "grace@squadio.example",
    role: "viewer",
    expiresAt: new Date("2026-11-30T10:00:00.000Z"),
    link: `https://squadio.example/invitations/${id}`,
  },
];

const invited: InviteAction = async () => ({ error: null, invitationId: id, values: null });
const revoked: RevokeAction = async () => ({ error: null });

function renderPanel(props: Partial<Parameters<typeof InvitationsPanel>[0]> = {}) {
  return renderWithIntl(
    <InvitationsPanel
      invitations={invitations}
      signUpOpen
      invite={invited}
      revoke={revoked}
      {...props}
    />,
  );
}

// Radix's radio group measures its hidden input; jsdom has no ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

async function openInvite(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Invitar" }));
  return screen.getByRole("dialog", { name: "Invitar a alguien" });
}

describe("InvitationsPanel, inviting", () => {
  it("invites from a dialog that starts on the email", async () => {
    const user = userEvent.setup();
    renderPanel();

    const dialog = await openInvite(user);

    expect(dialog).toHaveAccessibleDescription(
      "Creamos un enlace que solo sirve a la cuenta con ese email, durante 7 días.",
    );
    expect(within(dialog).getByRole("textbox", { name: "Email" })).toHaveFocus();
  });

  it("offers a member or a viewer, a member by default, and never the owner", async () => {
    const user = userEvent.setup();
    renderPanel();

    const dialog = within(await openInvite(user));

    const roles = dialog.getAllByRole("radio");
    expect(roles.map((radio) => radio.getAttribute("value"))).toEqual(["member", "viewer"]);
    expect(dialog.getByRole("radio", { name: "Miembro" })).toBeChecked();
    expect(dialog.getByRole("radio", { name: "Lector" })).toHaveAccessibleDescription(
      "Solo lee, sin dinero.",
    );
  });

  it("sends the typed email and the chosen role, then gives the link to copy", async () => {
    const user = userEvent.setup();
    const invite = vi.fn<InviteAction>(invited);
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    renderPanel({ invite });

    const dialog = await openInvite(user);
    await user.type(
      within(dialog).getByRole("textbox", { name: "Email" }),
      "grace@squadio.example",
    );
    await user.click(within(dialog).getByRole("radio", { name: "Lector" }));
    await user.click(within(dialog).getByRole("button", { name: "Crear la invitación" }));

    const sent = invite.mock.calls[0]?.[1];
    expect(sent?.get("email")).toBe("grace@squadio.example");
    expect(sent?.get("role")).toBe("viewer");

    const made = await screen.findByRole("dialog", { name: "Manda este enlace" });
    expect(made).toHaveAccessibleDescription(
      "Squadio no envía emails: cópialo y mándalo tú a grace@squadio.example.",
    );
    expect(within(made).getByText(`https://squadio.example/invitations/${id}`)).toBeVisible();
    await user.click(within(made).getByRole("button", { name: "Copiar el enlace" }));
    expect(writeText).toHaveBeenCalledWith(`https://squadio.example/invitations/${id}`);
    expect(await within(made).findByRole("button", { name: "Enlace copiado" })).toBeVisible();

    await user.click(within(made).getByRole("button", { name: "Hecho" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Opened again, it starts afresh, on an empty email.
    const again = within(await openInvite(user));
    expect(again.getByRole("textbox", { name: "Email" })).toHaveValue("");
  });

  it("cannot be closed while the invitation is being created", async () => {
    const user = userEvent.setup();
    renderPanel({ invite: () => new Promise<never>(() => {}) });

    const dialog = await openInvite(user);
    await user.type(within(dialog).getByRole("textbox", { name: "Email" }), "ada@squadio.example");
    await user.click(within(dialog).getByRole("button", { name: "Crear la invitación" }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    expect(screen.getByRole("dialog", { name: "Invitar a alguien" })).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Creando…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("stays busy until the page lists the new invitation, then focuses its copy", async () => {
    const user = userEvent.setup();
    const invite = vi.fn<InviteAction>(invited);
    const { rerender } = renderPanel({ invitations: [], invite });

    const dialog = await openInvite(user);
    await user.type(
      within(dialog).getByRole("textbox", { name: "Email" }),
      "grace@squadio.example",
    );
    await user.click(within(dialog).getByRole("button", { name: "Crear la invitación" }));
    const busy = await within(dialog).findByRole("button", { name: "Creando…" });
    await user.click(busy);
    expect(invite).toHaveBeenCalledTimes(1);

    rerender(
      // The same provider renderWithIntl gives, so the panel keeps its state.
      <NextIntlClientProvider locale="es" messages={es} timeZone="Europe/Madrid">
        <InvitationsPanel invitations={invitations} signUpOpen invite={invite} revoke={revoked} />
      </NextIntlClientProvider>,
    );
    const made = await screen.findByRole("dialog", { name: "Manda este enlace" });
    await waitFor(() =>
      expect(within(made).getByRole("button", { name: "Copiar el enlace" })).toHaveFocus(),
    );
  });

  it("says the link was copied to a screen reader too", async () => {
    const user = userEvent.setup();
    renderPanel();

    const dialog = await openInvite(user);
    await user.type(
      within(dialog).getByRole("textbox", { name: "Email" }),
      "grace@squadio.example",
    );
    await user.click(within(dialog).getByRole("button", { name: "Crear la invitación" }));
    const made = await screen.findByRole("dialog", { name: "Manda este enlace" });
    await user.click(within(made).getByRole("button", { name: "Copiar el enlace" }));

    await waitFor(() =>
      expect(within(made).getByRole("status")).toHaveTextContent("Enlace copiado"),
    );
  });

  it("says why the email was refused, tied to the field, and keeps what was typed", async () => {
    const user = userEvent.setup();
    renderPanel({
      invite: async () => ({
        error: "invalid",
        invitationId: null,
        values: { email: "ada@", role: "viewer" },
      }),
    });

    const dialog = within(await openInvite(user));
    await user.type(dialog.getByRole("textbox", { name: "Email" }), "ada@");
    await user.click(dialog.getByRole("radio", { name: "Lector" }));
    await user.click(dialog.getByRole("button", { name: "Crear la invitación" }));

    const email = dialog.getByRole("textbox", { name: "Email" });
    await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"));
    expect(email).toHaveAccessibleDescription("Escribe un email válido.");
    expect(email).toHaveValue("ada@");
    expect(dialog.getByRole("radio", { name: "Lector" })).toBeChecked();
  });

  it("leads to the invitation already pending for the email", async () => {
    const user = userEvent.setup();
    renderPanel({ invite: async () => ({ error: "pending", invitationId: id, values: null }) });

    const dialog = within(await openInvite(user));
    await user.type(dialog.getByRole("textbox", { name: "Email" }), "grace@squadio.example");
    await user.click(dialog.getByRole("button", { name: "Crear la invitación" }));

    const alert = await dialog.findByRole("alert");
    expect(alert).toHaveTextContent("Ya hay una invitación pendiente para ese email.");
    await user.click(within(alert).getByRole("button", { name: "Ver la invitación" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const row = document.getElementById(`invitation-${id}`);
    expect(row).toHaveAttribute("data-highlighted");
    await waitFor(() => expect(row).toHaveFocus());
  });

  it("says when the organization holds the most pending invitations", async () => {
    const user = userEvent.setup();
    renderPanel({ invite: async () => ({ error: "limit", invitationId: null, values: null }) });

    const dialog = within(await openInvite(user));
    await user.type(dialog.getByRole("textbox", { name: "Email" }), "ada@squadio.example");
    await user.click(dialog.getByRole("button", { name: "Crear la invitación" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("Hay 20 invitaciones pendientes");
    expect(dialog.getByRole("textbox", { name: "Email" })).not.toHaveAttribute("aria-invalid");
  });
});

describe("InvitationsPanel, the pending invitations", () => {
  it("lists each with its email, role and expiry", () => {
    renderPanel();

    const list = screen.getByRole("region", { name: "Invitaciones pendientes" });
    const item = within(list).getByRole("listitem");
    expect(item).toHaveTextContent("grace@squadio.example");
    expect(item).toHaveTextContent("Lector");
    expect(item).toHaveTextContent("Caduca el 30 nov 2026");
  });

  it("says when none is pending", () => {
    renderPanel({ invitations: [] });

    expect(screen.getByText("No hay invitaciones pendientes.")).toBeInTheDocument();
  });

  it("copies an invitation's link, and says so", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    renderPanel();

    await user.click(
      screen.getByRole("button", {
        name: "Copiar el enlace de la invitación a grace@squadio.example",
      }),
    );

    expect(writeText).toHaveBeenCalledWith(`https://squadio.example/invitations/${id}`);
    // Said to a screen reader, and shown beside the button.
    await waitFor(() => expect(screen.getAllByText("Enlace copiado")).toHaveLength(2));
    const shown = screen.getAllByText("Enlace copiado").find((node) => !node.closest(".sr-only"));
    expect(shown).toBeVisible();
  });

  it("shows the link to select, and warns not to post it", () => {
    renderPanel();

    expect(screen.getByText(`https://squadio.example/invitations/${id}`)).toBeInTheDocument();
    expect(screen.getByText(/No publiques el enlace/)).toBeInTheDocument();
  });

  it("revokes only after a confirmation that starts on Cancel and confirms in red", async () => {
    const user = userEvent.setup();
    const revoke = vi.fn<RevokeAction>(revoked);
    renderPanel({ revoke });

    const trigger = screen.getByRole("button", {
      name: "Revocar la invitación a grace@squadio.example",
    });
    expect(trigger).toHaveAttribute("data-variant", "outline");
    await user.click(trigger);

    const dialog = screen.getByRole("alertdialog", {
      name: "¿Revocar la invitación a grace@squadio.example?",
    });
    expect(dialog).toHaveAccessibleDescription(
      "Su enlace dejará de funcionar. Podrás invitar otra vez con uno nuevo.",
    );
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    expect(revoke).not.toHaveBeenCalled();

    const confirm = within(dialog).getByRole("button", { name: "Revocar" });
    expect(confirm).toHaveAttribute("data-variant", "destructive");
    await user.click(confirm);

    expect(revoke.mock.calls[0]?.[1].get("invitationId")).toBe(id);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Invitaciones pendientes" })).toHaveFocus(),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("keeps the confirmation open with the reason when revoking is refused", async () => {
    const user = userEvent.setup();
    renderPanel({ revoke: async () => ({ error: "not-found" }) });

    await user.click(
      screen.getByRole("button", { name: "Revocar la invitación a grace@squadio.example" }),
    );
    const dialog = screen.getByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Revocar" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Esa invitación ya no está pendiente.",
    );
  });

  it("says that only an existing account can accept while sign-up is closed, and only then", () => {
    const { unmount } = renderPanel({ signUpOpen: false });
    expect(screen.getByText(/solo puede aceptar alguien que ya tenga cuenta/)).toBeInTheDocument();

    unmount();
    renderPanel({ signUpOpen: true });
    expect(screen.queryByText(/ya tenga cuenta/)).not.toBeInTheDocument();
  });
});
