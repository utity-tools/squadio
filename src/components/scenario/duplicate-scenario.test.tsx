import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { DuplicateButton, type SendDuplicate } from "./duplicate-scenario";

const push = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push }) }));

// docs/domain.md, "Duplicating a scenario": «Duplicar» makes a draft copy and opens it; with rate
// access only. The scenario's page offers it in its ⋯ (scenario-actions.test.tsx).

const COPY = "00000000-0000-4000-8000-0000000000c0";
const copied: SendDuplicate = async () => ({ ok: true, scenarioId: COPY });

describe("DuplicateButton", () => {
  it("sends the scenario and the page's locale, then opens the copy", async () => {
    push.mockReset();
    const send = vi.fn(copied);
    renderWithIntl(<DuplicateButton scenarioId="s1" name="Plan A" send={send} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Duplicar Plan A" }));
    expect(send).toHaveBeenCalledWith({ scenarioId: "s1", locale: "es" });
    expect(push).toHaveBeenCalledWith(`/scenarios/${COPY}`);
  });

  it("is ready again once the copy's page has opened, for when one comes back to this page", async () => {
    // The router keeps a page it leaves, with its state, and shows it again on the way back.
    push.mockReset();
    renderWithIntl(<DuplicateButton scenarioId="s1" name="Plan A" send={copied} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Duplicar Plan A" }));
    expect(push).toHaveBeenCalledWith(`/scenarios/${COPY}`);
    const button = screen.getByRole("button", { name: "Duplicar Plan A" });
    expect(button).toHaveTextContent("Duplicar");
    expect(button).not.toHaveAttribute("aria-disabled");
  });

  it("says why it was refused and stays where it was, ready to try again", async () => {
    push.mockReset();
    const send = vi.fn<SendDuplicate>(async () => ({ ok: false, reason: "too-many" }));
    renderWithIntl(<DuplicateButton scenarioId="s1" name="Plan A" send={send} />, { locale: "en" });
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Duplicate Plan A" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This project already has 20 scenarios, the most it can hold.",
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Duplicate Plan A" })).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  it("answers an unknown refusal or a thrown action as a failure", async () => {
    const send = vi
      .fn<SendDuplicate>()
      .mockResolvedValueOnce({ ok: false, reason: "invalid" })
      .mockRejectedValueOnce(new Error("network"));
    renderWithIntl(<DuplicateButton scenarioId="s1" name="Plan A" send={send} />);
    const user = userEvent.setup();
    for (let attempt = 0; attempt < 2; attempt++) {
      await user.click(screen.getByRole("button", { name: "Duplicar Plan A" }));
      expect(screen.getByRole("alert")).toHaveTextContent(
        "No se ha podido duplicar el escenario. Vuelve a intentarlo.",
      );
    }
  });

  it("has no axe violations", async () => {
    renderWithIntl(<DuplicateButton scenarioId="s1" name="Plan A" send={copied} />);
    await expectNoAxeViolations();
  });
});
