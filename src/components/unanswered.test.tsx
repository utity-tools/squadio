import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/test/render";

import { InvitationView } from "./invitations/invitation-view";
import { InvitationsPanel } from "./members/invitations-panel";
import { MembersList } from "./members/members-list";
import { DangerZone } from "./organization/danger-zone";
import { OwnOrganizations } from "./organization/own-organizations";
import { StartOrganization } from "./organization/start-organization";
import { CategorySheet } from "./projects/category-sheet";
import { NewProjectSheet } from "./projects/new-project-sheet";
import { NewScenarioButton } from "./projects/new-scenario-button";
import { OrganizationSwitcher } from "./shell/organization-switcher";
import { ToastProvider } from "./ui/toast";

// A request that never answers (the network, or the firewall's 403) is told where it was made. It
// used to reach the error boundary, which took the whole page away.

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const rejects = async () => {
  throw new Error("An unexpected response was received from the server.");
};
const id = "0b5e0c1e-0000-4000-8000-000000000300";
const invitation = { role: "viewer" as const, expiresAt: new Date("2026-11-30T10:00:00.000Z") };
const own = [
  { id, name: "Synthetic Consulting", example: false },
  { id: `${id.slice(0, -1)}1`, name: "Other Synthetic", example: false },
];
const member = { id, userId: id, name: "Ada", email: null, role: "member" as const, you: false };

type Case = { what: string; ui: ReactElement; press: (string | RegExp)[]; typed?: string };
const cases: Case[] = [
  {
    what: "creating a scenario",
    ui: <NewScenarioButton action={rejects} projectId={id} hasCategories />,
    press: ["Crear escenario"],
  },
  {
    what: "creating a project",
    ui: <NewProjectSheet action={rejects} trigger="new" />,
    press: ["Nuevo proyecto", "Crear proyecto"],
  },
  {
    what: "saving a category",
    ui: <CategorySheet netAnnualHours={1550} action={rejects} />,
    press: ["Añadir categoría", "Guardar categoría"],
  },
  {
    what: "deleting the account",
    ui: (
      <DangerZone
        organizationName={null}
        counts={null}
        deleteOrganization={rejects}
        deleteAccount={rejects}
      />
    ),
    press: ["Borrar tu cuenta…", "Borrar mi cuenta"],
  },
  {
    what: "starting an organization",
    ui: <StartOrganization canAdopt={false} action={rejects} />,
    press: [/^Crear/],
  },
  {
    what: "switching organization on its page",
    ui: <OwnOrganizations organizations={own} activeId={id} switchTo={rejects} />,
    press: [/^Trabajar aquí/],
  },
  {
    what: "accepting an invitation",
    ui: (
      <InvitationView
        invitationId={id}
        accept={rejects}
        open={rejects}
        invitation={{
          ...invitation,
          organizationId: "0b5e0c1e-0000-4000-8000-000000000400",
          organizationName: "Synthetic Consulting",
          inviterName: "Ada",
          refusal: null,
        }}
      />
    ),
    press: [/^Aceptar/],
  },
  {
    what: "inviting",
    ui: <InvitationsPanel invitations={[]} signUpOpen invite={rejects} revoke={rejects} />,
    press: ["Invitar", "Crear la invitación"],
  },
  {
    what: "revoking an invitation",
    ui: (
      <InvitationsPanel
        invitations={[{ ...invitation, id, email: "grace@squadio.example", link: "#" }]}
        signUpOpen
        invite={rejects}
        revoke={rejects}
      />
    ),
    press: [/^Revocar/, "Revocar"],
  },
  {
    what: "changing a role",
    ui: <MembersList members={[member]} manage={{ changeRole: rejects, remove: rejects }} />,
    press: [/lector/i, "Hacer lector"],
  },
  {
    what: "removing a member",
    ui: <MembersList members={[member]} manage={{ changeRole: rejects, remove: rejects }} />,
    press: [/^Quitar/, /^Quitar/],
  },
];

describe("a request that never answers", () => {
  it.each(cases)("is told when $what", async ({ ui, press }) => {
    const user = userEvent.setup();
    renderWithIntl(<ToastProvider>{ui}</ToastProvider>);

    for (const name of press) await user.click(screen.getByRole("button", { name }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Vuelve a intentarlo/);
  });

  it("is told when switching organization in the bar", async () => {
    const user = userEvent.setup();
    renderWithIntl(<OrganizationSwitcher organizations={own} activeId={id} switchTo={rejects} />);

    await user.click(screen.getByRole("button", { name: /Synthetic Consulting/ }));
    await user.click(screen.getByRole("menuitemradio", { name: /Other Synthetic/ }));

    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it("is told when deleting the organization", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <DangerZone
        organizationName="Synthetic Consulting"
        counts={null}
        deleteOrganization={rejects}
        deleteAccount={rejects}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Borrar la organización…" }));
    await user.type(screen.getByRole("textbox"), "Synthetic Consulting{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent(/Vuelve a intentarlo/);
  });

  it("keeps the email that was typed to invite", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <InvitationsPanel invitations={[]} signUpOpen invite={rejects} revoke={rejects} />,
    );
    await user.click(screen.getByRole("button", { name: "Invitar" }));
    await user.type(screen.getByRole("textbox", { name: "Email" }), "ada@squadio.example");
    await user.click(screen.getByRole("button", { name: "Crear la invitación" }));

    await screen.findByRole("alert");
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("ada@squadio.example");
  });
});
