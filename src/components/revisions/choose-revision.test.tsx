import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { Change } from "@/lib/revisions/change-check";
import type { ChoiceSide } from "@/lib/revisions/choice-side";
import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { ChooseRevision, type ChooseRevisionProps, type PreviewAnswer } from "./choose-revision";

// docs/domain.md, "Choosing a revision", and the design system's D-03: «Elegir esta revisión»
// shows the revision that leaves and this one face to face, lists what changed since this one was
// made, or says nothing did, and chooses it on confirmation. Nothing in the list blocks.
// Synthetic data only.

const REVISION = "6d656d6f-0000-4000-8000-000000000501";

const ENTERING: ChoiceSide = {
  scenario: { id: "plan-a", name: "Plan A" },
  number: 1,
  netMarginCents: 3_800_000,
  netMarginBasisPoints: 3170,
  status: "green",
};
const LEAVING: ChoiceSide = {
  scenario: { id: "plan-b", name: "Plan B" },
  number: 2,
  netMarginCents: 2_940_000,
  netMarginBasisPoints: 2450,
  status: "amber",
};

const props = (overrides: Partial<ChooseRevisionProps> = {}): ChooseRevisionProps => ({
  revisionId: REVISION,
  number: 1,
  baseVersion: 3,
  chosen: false,
  focusTargetIds: ["chip", "name"],
  preview: async () => ({ ok: true, changes: [], leaving: null, entering: ENTERING }),
  send: async () => ({ ok: true }),
  ...overrides,
});

const checked =
  (changes: Change[], leaving: ChoiceSide | null = null) =>
  async (): Promise<PreviewAnswer> => ({ ok: true, changes, leaving, entering: ENTERING });

const open = async (user = userEvent.setup()) => {
  await user.click(screen.getByRole("button", { name: "Elegir esta revisión" }));
  return within(await screen.findByRole("dialog"));
};

/** The areas that changed: each one's name and what it says, plain spaces. */
const found = (box: Pick<typeof screen, "getAllByRole">) =>
  box
    .getAllByRole("listitem")
    .filter((item) => item.querySelector("p"))
    .map((item) => [...item.querySelectorAll("p")].map((p) => p.textContent?.replace(/\s/g, " ")));

/** The areas folded as unchanged, by name. */
const same = (box: Pick<typeof screen, "getAllByRole">) =>
  box
    .getAllByRole("listitem")
    .filter((item) => !item.querySelector("p"))
    .map((item) => item.textContent);

describe("ChooseRevision", () => {
  it("says nothing changed, and chooses the revision on confirmation", async () => {
    const send = vi.fn<ChooseRevisionProps["send"]>(async () => ({ ok: true }));
    renderWithIntl(<ChooseRevision {...props({ send })} />);
    const user = userEvent.setup();

    const dialog = await open(user);
    expect(dialog.getByRole("heading", { name: "¿Elegir la revisión 1?" })).toBeTruthy();
    expect(await dialog.findByText("Nada ha cambiado desde que se hizo")).toBeTruthy();
    await user.click(dialog.getByRole("button", { name: "Elegir la revisión 1" }));

    expect(send).toHaveBeenCalledWith({ revisionId: REVISION, baseVersion: 3 });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("faces the revision that leaves, and lists only what changed, folding the rest", async () => {
    const preview = checked(
      [
        { kind: "team", added: 0, removed: 1, changed: 0 },
        { kind: "load", person: { id: "p", name: "Person p" }, now: true, weeks: 2 },
        { kind: "price", then: 20_000_000, now: 21_000_000 },
        { kind: "overhead", then: 1500, now: 1600 },
        { kind: "rulesVersion", then: 1, now: 2 },
      ],
      LEAVING,
    );
    renderWithIntl(<ChooseRevision {...props({ preview })} />);

    const dialog = await open();
    // The two face to face, each with its net margin and status.
    expect(
      dialog.getByText("Deja de ser la elegida").parentElement?.textContent?.replace(/\s/g, " "),
    ).toBe("Deja de ser la elegidaPlan B · revisión 229.400 € · 24,5 %Bajo objetivo");
    expect(
      dialog.getByText("Pasa a ser la elegida").parentElement?.textContent?.replace(/\s/g, " "),
    ).toBe("Pasa a ser la elegidaPlan A · revisión 138.000 € · 31,7 %En objetivo");

    const box = within(await dialog.findByRole("region", { name: "Comprobaciones" }));
    expect(box.getByRole("status").textContent?.replace(/\s/g, " ")).toBe(
      "5 cambios desde que se hizo",
    );
    expect(found(box)).toEqual([
      [
        "Equipo",
        "Equipo: se ha guardado otro desde entonces (1 quitada). Se conserva, y vuelve al editor si se quita la elección.",
      ],
      [
        "Carga de las personas",
        "Carga de Person p: ahora pasa del 100 % en 2 semanas de la revisión; cuando se hizo, en ninguna.",
      ],
      [
        "Condiciones del proyecto",
        "Precio o tope: entonces 200.000 €; ahora 210.000 €.",
        "Overhead: entonces 15 %; ahora 16 %.",
      ],
      [
        "Reglas de cálculo",
        "Reglas de cálculo: la revisión se hizo con la versión 1 y ahora rige la 2. Su resultado no se recalcula.",
      ],
    ]);
    expect(box.getByText("2 sin cambios")).toBeTruthy();
    expect(same(box)).toEqual(["Tarifas", "Costes extra"]);
    // Said in words: the icons only repeat it.
    expect(
      box.getByText("La revisión conserva sus valores: nada de esto impide elegirla."),
    ).toBeTruthy();
    // Nothing in the list blocks.
    expect(dialog.getByRole("button", { name: "Elegir la revisión 1" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expectNoAxeViolations();
  });

  it("folds every area when nothing changed, and shows only the revision that enters", async () => {
    renderWithIntl(<ChooseRevision {...props()} />);

    const dialog = await open();
    const box = within(await dialog.findByRole("region", { name: "Comprobaciones" }));
    expect(box.getByText("6 comprobaciones, sin cambios")).toBeTruthy();
    expect(same(box)).toEqual([
      "Equipo",
      "Tarifas",
      "Carga de las personas",
      "Costes extra",
      "Condiciones del proyecto",
      "Reglas de cálculo",
    ]);
    expect(box.getByRole("status")).toHaveTextContent("Nada ha cambiado desde que se hizo");
    expect(dialog.queryByText("Deja de ser la elegida")).toBeNull();
    expect(dialog.getByText("Pasa a ser la elegida")).toBeTruthy();
    // With nothing changed there is nothing to say it does not stop.
    expect(box.queryByText(/nada de esto impide/)).toBeNull();
    await expectNoAxeViolations();
  });

  it("counts one change in the singular, in English too", async () => {
    const preview = checked([{ kind: "extraCosts" }]);
    renderWithIntl(<ChooseRevision {...props({ preview })} />, { locale: "en" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Choose this revision" }));
    const box = within(await screen.findByRole("region", { name: "Checks" }));
    expect(box.getByRole("status")).toHaveTextContent("1 change since it was made");
    expect(found(box)).toEqual([["Extra costs", "Extra costs: others were saved since."]]);
    expect(box.getByText("5 unchanged")).toBeTruthy();
  });

  it("tells the check in one live region, there before the answer, and is never busy", async () => {
    let answer: (value: PreviewAnswer) => void = () => {};
    const preview = () => new Promise<PreviewAnswer>((resolve) => (answer = resolve));
    renderWithIntl(<ChooseRevision {...props({ preview })} />);

    const dialog = await open();
    const live = dialog.getByRole("status");
    expect(live).toHaveTextContent("Comprobando qué ha cambiado…");
    expect(screen.getByRole("dialog")).not.toHaveAttribute("aria-busy", "true");
    answer({ ok: true, changes: [], leaving: null, entering: ENTERING });

    await dialog.findByRole("region", { name: "Comprobaciones" });
    expect(dialog.getByRole("status")).toBe(live);
    expect(live).toHaveTextContent("Nada ha cambiado desde que se hizo");
  });

  it("sends the page's ?access=none with both requests", async () => {
    const preview = vi.fn<ChooseRevisionProps["preview"]>(checked([]));
    const send = vi.fn<ChooseRevisionProps["send"]>(async () => ({ ok: true }));
    renderWithIntl(<ChooseRevision {...props({ preview, send, access: "none" })} />);
    const user = userEvent.setup();

    const dialog = await open(user);
    await dialog.findByText("Nada ha cambiado desde que se hizo");
    await user.click(dialog.getByRole("button", { name: "Elegir la revisión 1" }));

    expect(preview).toHaveBeenCalledWith({ revisionId: REVISION, access: "none" });
    expect(send).toHaveBeenCalledWith({ revisionId: REVISION, access: "none", baseVersion: 3 });
  });

  it("says why it was refused and stays open", async () => {
    const send = vi.fn(async () => ({ ok: false as const, reason: "missing-rate" }));
    renderWithIntl(<ChooseRevision {...props({ send })} />, { locale: "en" });
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Choose this revision" }));
    const dialog = within(await screen.findByRole("dialog"));
    await dialog.findByText("Nothing has changed since it was made");
    await user.click(dialog.getByRole("button", { name: "Choose revision 1" }));

    expect(dialog.getByRole("alert")).toHaveTextContent(
      "This revision has categories without a rate: its staff cost is undetermined, so it cannot be chosen.",
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("says the check failed and offers no choice", async () => {
    const preview = async (): Promise<PreviewAnswer> => ({ ok: false, reason: "failed" });
    renderWithIntl(<ChooseRevision {...props({ preview })} />);

    const dialog = await open();
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "No se ha podido comprobar qué ha cambiado.",
    );
    expect(dialog.queryByRole("button", { name: "Elegir la revisión 1" })).toBeNull();
    expect(dialog.getByRole("button", { name: "Cerrar" })).toBeTruthy();
    // No area passes a check that was not made.
    expect(dialog.queryByRole("region", { name: "Comprobaciones" })).toBeNull();
  });

  it("moves the focus to the chip and says so once the page shows it chosen", async () => {
    /** The page, which shows the revision chosen once the action answers. */
    function Page() {
      const [chosen, setChosen] = useState(false);
      const send = async () => {
        setChosen(true);
        return { ok: true as const };
      };
      return (
        <>
          <span id="chip" tabIndex={-1}>
            Revisión elegida
          </span>
          <ChooseRevision {...props({ chosen, send })} />
        </>
      );
    }
    renderWithIntl(<Page />);
    const user = userEvent.setup();
    const dialog = await open(user);
    await dialog.findByText("Nada ha cambiado desde que se hizo");
    await user.click(dialog.getByRole("button", { name: "Elegir la revisión 1" }));

    expect(document.activeElement?.id).toBe("chip");
    expect(screen.getByRole("status")).toHaveTextContent("Revisión 1 elegida.");
    expect(screen.queryByRole("button", { name: "Elegir esta revisión" })).toBeNull();
  });

  it("moves the focus to the next target when the first cannot take it, the panel hidden", async () => {
    function Page() {
      const [chosen, setChosen] = useState(false);
      const send = async () => {
        setChosen(true);
        return { ok: true as const };
      };
      return (
        <>
          {/* There, but it cannot take the focus, as the card's with its panel hidden. */}
          <span id="chip">Revisión elegida</span>
          <h1 id="name" tabIndex={-1}>
            Plan A · Revisión 1
          </h1>
          <ChooseRevision {...props({ chosen, send })} />
        </>
      );
    }
    renderWithIntl(<Page />);
    const user = userEvent.setup();
    const dialog = await open(user);
    await dialog.findByText("Nada ha cambiado desde que se hizo");
    await user.click(dialog.getByRole("button", { name: "Elegir la revisión 1" }));

    expect(document.activeElement?.id).toBe("name");
  });
});
