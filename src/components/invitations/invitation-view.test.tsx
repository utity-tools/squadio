import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { InvitationView as View } from "@/db/accept-invitation";
import { renderWithIntl } from "@/test/render";

import { type AcceptAction, InvitationView, type OpenAction } from "./invitation-view";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => router,
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// The design system's D-13: before accepting, what the role will see and can do; once it cannot
// be accepted, a decision box that says why and the way out. Synthetic data only.

const id = "0b5e0c1e-0000-4000-8000-000000000300";
const organizationId = "0b5e0c1e-0000-4000-8000-000000000400";
const invitation: View = {
  organizationId,
  organizationName: "Synthetic Consulting",
  role: "viewer",
  inviterName: "Ada Synthetic",
  expiresAt: new Date("2026-11-30T10:00:00.000Z"),
  refusal: null,
};
const accepted: AcceptAction = async () => ({ error: null });
const opened: OpenAction = async () => ({ ok: true });

const rows = () => screen.getAllByRole("listitem").map((item) => item.textContent);

beforeEach(() => router.push.mockReset());

describe("InvitationView", () => {
  it("names the organization, who invites, the role and when it expires", () => {
    renderWithIntl(
      <InvitationView invitationId={id} invitation={invitation} accept={accepted} open={opened} />,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Te invitan a Synthetic Consulting" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ada Synthetic te invita como lector.")).toBeInTheDocument();
    expect(screen.getByText("La invitación caduca el 30 nov 2026.")).toBeInTheDocument();
  });

  it.each(["used", "revoked", "expired", "unverified", "already-member"] as const)(
    "names only the organization once it is %s, without saying it invites",
    (refusal) => {
      renderWithIntl(
        <InvitationView
          invitationId={id}
          invitation={{ ...invitation, refusal }}
          accept={accepted}
          open={opened}
        />,
      );

      expect(
        screen.getByRole("heading", { level: 1, name: "Invitación a Synthetic Consulting" }),
      ).toBeInTheDocument();
      expect(screen.queryByText(/te invita/)).not.toBeInTheDocument();
    },
  );

  it("names only the organization in English once it cannot be accepted", () => {
    renderWithIntl(
      <InvitationView
        invitationId={id}
        invitation={{ ...invitation, refusal: "expired" }}
        accept={accepted}
        open={opened}
      />,
      { locale: "en" },
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Invitation to Synthetic Consulting" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/invites you/)).not.toBeInTheDocument();
  });

  it("says what a viewer will see and cannot do, before accepting", () => {
    renderWithIntl(
      <InvitationView invitationId={id} invitation={invitation} accept={accepted} open={opened} />,
    );

    expect(rows()).toEqual([
      "VerásProyectos, escenarios y equipos, sin tarifas ni costes.",
      "No podrásEditarlos.",
    ]);
  });

  it("says what a member will see and can do, before accepting", () => {
    renderWithIntl(
      <InvitationView
        invitationId={id}
        invitation={{ ...invitation, role: "member" }}
        accept={accepted}
        open={opened}
      />,
      { locale: "en" },
    );

    expect(rows()).toEqual([
      "You'll seeRates, costs and margins.",
      "You canEdit teams, projects and people.",
    ]);
  });

  it("accepts the invitation by its id, in the page's locale", async () => {
    const user = userEvent.setup();
    const accept = vi.fn<AcceptAction>(accepted);
    renderWithIntl(
      <InvitationView invitationId={id} invitation={invitation} accept={accept} open={opened} />,
      { locale: "en" },
    );

    await user.click(screen.getByRole("button", { name: "Accept the invitation" }));

    const sent = accept.mock.calls[0]?.[1];
    expect(sent?.get("invitationId")).toBe(id);
    expect(sent?.get("locale")).toBe("en");
  });

  it("says why accepting failed, and keeps the button and its focus", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <InvitationView
        invitationId={id}
        invitation={invitation}
        accept={async () => ({ error: "failed" })}
        open={opened}
      />,
    );
    const button = screen.getByRole("button", { name: "Aceptar la invitación" });

    await user.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido aceptar la invitación. Vuelve a intentarlo.",
    );
    expect(button).toHaveFocus();
  });

  it("says in a decision box why accepting was refused, and moves the focus to it", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <InvitationView
        invitationId={id}
        invitation={invitation}
        accept={async () => ({ error: "revoked" })}
        open={opened}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Aceptar la invitación" }));

    const box = await screen.findByRole("group", { name: "Esta invitación se revocó" });
    expect(box).toHaveAccessibleDescription("Pide una nueva a Ada Synthetic.");
    expect(box).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Aceptar la invitación" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Invitación a Synthetic Consulting" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/te invita/)).not.toBeInTheDocument();
  });

  it.each([
    ["used", "Ya se aceptó esta invitación", "Pide una nueva a Ada Synthetic."],
    ["revoked", "Esta invitación se revocó", "Pide una nueva a Ada Synthetic."],
    ["expired", "Esta invitación caducó", "Pide una nueva a Ada Synthetic."],
  ] as const)(
    "offers no acceptance when it is %s, and leads to the start",
    (refusal, title, detail) => {
      renderWithIntl(
        <InvitationView
          invitationId={id}
          invitation={{ ...invitation, refusal }}
          accept={accepted}
          open={opened}
        />,
      );

      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.getByText(detail)).toBeInTheDocument();
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Aceptar la invitación" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Ir al inicio" })).toHaveAttribute("href", "/");
    },
  );

  it("tells an account whose email is not verified how to verify it, and leads to the start", () => {
    renderWithIntl(
      <InvitationView
        invitationId={id}
        invitation={{ ...invitation, refusal: "unverified" }}
        accept={accepted}
        open={opened}
      />,
    );

    expect(screen.getByText("Tu email está sin verificar")).toBeInTheDocument();
    expect(screen.getByText(/Verifícalo allí y vuelve a entrar/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aceptar la invitación" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir al inicio" })).toHaveAttribute("href", "/");
  });

  it("opens the organization for a member, switching to it first", async () => {
    const user = userEvent.setup();
    const open = vi.fn<OpenAction>(opened);
    renderWithIntl(
      <InvitationView
        invitationId={id}
        invitation={{ ...invitation, refusal: "already-member" }}
        accept={accepted}
        open={open}
      />,
    );

    expect(screen.getByText("Ya eres miembro")).toBeInTheDocument();
    expect(
      screen.getByText("Ya estás en Synthetic Consulting: ábrela para trabajar en ella."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Abrir Synthetic Consulting" }));

    expect(open).toHaveBeenCalledWith(organizationId);
    expect(router.push).toHaveBeenCalledWith("/organization");
  });

  it("says when the organization could not be opened", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <InvitationView
        invitationId={id}
        invitation={{ ...invitation, refusal: "already-member" }}
        accept={accepted}
        open={async () => ({ ok: false })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Abrir Synthetic Consulting" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se ha podido abrir Synthetic Consulting. Vuelve a intentarlo.",
    );
    expect(router.push).not.toHaveBeenCalled();
  });
});
