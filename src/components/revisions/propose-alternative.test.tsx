import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import type { ProposeAlternativeProps, SendProposal } from "./propose-alternative";
import { RevisionActions } from "./revision-actions";

const push = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push }),
  Link: (props: ComponentProps<"a">) => <a {...props} />,
}));

// docs/domain.md, "Derived alternative", and the design system's D-06: «Proponer alternativa» on a
// revision asks first, saying what it makes, where from and where it will be; confirmed, it makes
// a new draft of its project and opens it in the editor. A refusal is said in the dialog.

const REVISION = "6d656d6f-0000-4000-8000-000000000501";
const ALTERNATIVE = "00000000-0000-4000-8000-0000000000a1";
const proposed: SendProposal = async () => ({ ok: true, scenarioId: ALTERNATIVE });

const render = (props: Partial<ProposeAlternativeProps> = {}, locale: "es" | "en" = "es") =>
  renderWithIntl(
    <RevisionActions
      number={2}
      scenarioHref="/scenarios/plan-a"
      proposal={{
        revisionId: REVISION,
        send: proposed,
        source: { scenarioName: "Plan A", number: 2 },
        name: "Plan A (alternativa)",
        waits: true,
        ...props,
      }}
    />,
    { locale },
  );

const openDialog = async (user = userEvent.setup(), name = "Proponer alternativa") => {
  await user.click(screen.getByRole("button", { name: /^(Acciones de|Actions for) / }));
  await user.click(screen.getByRole("menuitem", { name }));
  return screen.getByRole("dialog");
};

describe("ProposeAlternative", () => {
  it("asks first: what it makes, where from and where it will be, sending nothing", async () => {
    const send = vi.fn(proposed);
    render({ send });
    const dialog = await openDialog();

    expect(within(dialog).getByRole("heading", { name: "Proponer una alternativa" })).toBeVisible();
    expect(dialog).toHaveAccessibleDescription(
      "Crea un borrador con el equipo y los costes de esta revisión, que no cambia.",
    );
    expect(dialog).toHaveTextContent("Plan A · revisión 2");
    expect(dialog).toHaveTextContent("Plan A (alternativa)Alternativa");
    expect(dialog).toHaveTextContent(
      "Aparecerá en «Por decidir» mientras la revisión 2 sea la elegida.",
    );
    expect(send).not.toHaveBeenCalled();
  });

  it("says it will not wait when the revision is not the chosen one", async () => {
    render({ waits: false });
    const dialog = await openDialog();
    expect(dialog).toHaveTextContent(
      "No aparecerá en «Por decidir»: solo esperan ahí las alternativas de la revisión elegida.",
    );
    expect(dialog).not.toHaveTextContent("mientras la revisión");
  });

  it("speaks English", async () => {
    render({ name: "Plan A (alternative)" }, "en");
    const dialog = await openDialog(undefined, "Propose an alternative");
    expect(dialog).toHaveTextContent("Plan A · revision 2");
    expect(dialog).toHaveTextContent("Plan A (alternative)Alternative");
    expect(dialog).toHaveTextContent(
      "It will be in “To decide” while revision 2 is the chosen one.",
    );
  });

  it("confirmed, sends the revision and the page's locale, then opens the alternative", async () => {
    push.mockReset();
    const send = vi.fn(proposed);
    render({ send });
    const user = userEvent.setup();
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole("button", { name: "Proponer alternativa" }));
    expect(send).toHaveBeenCalledWith({ revisionId: REVISION, locale: "es" });
    expect(push).toHaveBeenCalledWith(`/scenarios/${ALTERNATIVE}`);
    // Closed with the move: going back to the revision does not find it open. It closes in the
    // move's transition, which React may commit a moment after the click.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("cancelled, sends nothing and gives the focus back to ⋯", async () => {
    const send = vi.fn(proposed);
    render({ send });
    const user = userEvent.setup();
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Acciones de la revisión 2" })).toHaveFocus();
  });

  it("says a refusal in the dialog, which stays open and ready to try again", async () => {
    push.mockReset();
    const send = vi.fn<SendProposal>(async () => ({ ok: false, reason: "too-many" }));
    render({ send, name: "Plan A (alternative)" }, "en");
    const user = userEvent.setup();
    const dialog = await openDialog(user, "Propose an alternative");

    await user.click(within(dialog).getByRole("button", { name: "Propose an alternative" }));
    const alert = within(dialog).getByRole("alert");
    expect(alert).toHaveTextContent("The alternative was not proposed");
    expect(alert).toHaveTextContent("This project already has 20 scenarios, the most it can hold.");
    expect(push).not.toHaveBeenCalled();
    expect(
      within(dialog).getByRole("button", { name: "Propose an alternative" }),
    ).not.toHaveAttribute("aria-disabled", "true");
  });

  it("forgets a refusal once closed", async () => {
    render({ send: async () => ({ ok: false, reason: "too-many" }) });
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole("button", { name: "Proponer alternativa" }));
    expect(within(dialog).getByRole("alert")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    expect(within(await openDialog(user)).queryByRole("alert")).toBeNull();
  });

  it("answers an unknown refusal or a thrown action as a failure", async () => {
    const send = vi
      .fn<SendProposal>()
      .mockResolvedValueOnce({ ok: false, reason: "invalid" })
      .mockRejectedValueOnce(new Error("network"));
    render({ send });
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    for (let attempt = 0; attempt < 2; attempt++) {
      await user.click(within(dialog).getByRole("button", { name: "Proponer alternativa" }));
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "No se ha podido proponer la alternativa. Vuelve a intentarlo.",
      );
    }
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("sends once while it is busy, and cannot be closed on the way", async () => {
    let finish: (answer: { ok: true; scenarioId: string }) => void = () => {};
    const send = vi.fn<SendProposal>(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render({ send });
    const user = userEvent.setup();
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole("button", { name: "Proponer alternativa" }));

    const busy = within(dialog).getByRole("button", { name: "Proponiendo…" });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(dialog).toHaveAttribute("aria-busy", "true");
    await user.click(busy);
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(send).toHaveBeenCalledTimes(1);
    finish({ ok: true, scenarioId: ALTERNATIVE });
  });

  it("has no axe violations, closed or open", async () => {
    render();
    await expectNoAxeViolations();
    await openDialog();
    await expectNoAxeViolations();
  });
});
