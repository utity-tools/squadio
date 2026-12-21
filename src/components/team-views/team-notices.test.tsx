import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { TeamNotice } from "@/lib/scenarios/team-notices";
import { renderWithIntl } from "@/test/render";

import { TeamNotices } from "./team-notices";

vi.mock("next/navigation", () => import("@/test/navigation"));

const ALL: TeamNotice[] = [
  { kind: "missingRate", tone: "bad", categories: ["Senior", "Junior"], sellRates: false },
  { kind: "missingPrice", tone: "warn" },
  { kind: "missingPeriod", tone: "warn" },
  { kind: "budgetCapExceeded", tone: "warn", revenueCents: 120_000_00, budgetCapCents: 100_000_00 },
  { kind: "overAllocation", tone: "warn", people: ["Marc Oliva"], weeks: 2, first: "a" },
  { kind: "outsidePeriod", tone: "warn", count: 2, first: "b" },
  { kind: "uncoveredPeriod", tone: "warn", startsLate: 10, endsEarly: null, first: "c" },
  { kind: "locked", tone: "plain", reason: "revision" },
];

const list = () => screen.getByRole("region", { name: "Avisos del equipo" });
const rows = () => within(list()).getAllByRole("listitem");
const row = (text: string | RegExp) => rows().find((item) => item.textContent?.match(text))!;

describe("TeamNotices", () => {
  it("draws nothing without notices", () => {
    const { container } = renderWithIntl(<TeamNotices notices={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("folds several into one line, in the heaviest's tone, that opens the list", async () => {
    renderWithIntl(<TeamNotices notices={ALL} />);
    const fold = screen.getByRole("button", { name: "8 avisos · uno impide elegir" });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    expect(fold).toHaveAttribute("data-tone", "bad");
    expect(screen.queryByRole("region", { name: "Avisos del equipo" })).toBeNull();

    await userEvent.click(fold);
    expect(fold).toHaveAttribute("aria-expanded", "true");
    expect(fold).toHaveAttribute("aria-controls", within(list()).getByRole("list").id);
    expect(rows()).toHaveLength(8);

    await userEvent.click(fold);
    expect(screen.queryByRole("region", { name: "Avisos del equipo" })).toBeNull();
  });

  it("says only how many while none blocks the choice", () => {
    renderWithIntl(<TeamNotices notices={ALL.slice(1)} />);
    expect(screen.getByRole("button", { name: "7 avisos" })).toHaveAttribute("data-tone", "warn");
  });

  it("starts folded again once it was down to one", async () => {
    function Page() {
      const [notices, setNotices] = useState(ALL);
      return (
        <>
          <TeamNotices notices={notices} />
          <button onClick={() => setNotices(ALL.slice(0, 1))}>one</button>
          <button onClick={() => setNotices(ALL)}>all</button>
        </>
      );
    }
    renderWithIntl(<Page />);
    await userEvent.click(screen.getByRole("button", { name: /^8 avisos/ }));
    await userEvent.click(screen.getByRole("button", { name: "one" }));
    await userEvent.click(screen.getByRole("button", { name: "all" }));
    expect(screen.getByRole("button", { name: /^8 avisos/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("shows a single notice as it is: folding it would save nothing", () => {
    renderWithIntl(<TeamNotices notices={ALL.slice(0, 1)} />);
    expect(rows()).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says each notice in one sentence, in the given order", () => {
    renderWithIntl(<TeamNotices notices={ALL} defaultOpen />);
    expect(rows().map((item) => item.textContent)).toEqual([
      "Faltan los costes de Senior y Junior: no se puede elegir.",
      "Falta el precio del proyecto: los ingresos y el margen quedan pendientes.",
      "Falta el periodo previsto: los costes recurrentes sin fechas no tienen sobre qué repartirse. Fíjalo en el proyecto o añade a alguien al equipo.",
      expect.stringMatching(/^Los ingresos, 120\.000\s€, superan el tope de 100\.000\s€\.$/),
      "Marc Oliva pasa del 100 % en 2 semanas.",
      "2 asignaciones caen fuera del periodo previsto.",
      "El equipo empieza 10 días después del periodo previsto.",
      "Equipo bloqueado: muestra la revisión elegida.",
    ]);
    expect(rows().map((item) => item.dataset.tone)).toEqual([
      "bad",
      "warn",
      "warn",
      "warn",
      "warn",
      "warn",
      "warn",
      "plain",
    ]);
  });

  it("counts the other over-allocated people", () => {
    renderWithIntl(
      <TeamNotices
        notices={[
          {
            kind: "overAllocation",
            tone: "warn",
            people: ["Marc Oliva", "Ana Ruiz", "Luis Gil"],
            weeks: 4,
            first: "a",
          },
        ]}
      />,
    );
    expect(rows()[0]).toHaveTextContent(
      "Marc Oliva y 2 personas más pasan del 100 % en alguna semana.",
    );
  });

  it("completes what is missing on the project, for a member who edits it", () => {
    renderWithIntl(<TeamNotices notices={ALL} defaultOpen projectHref="/projects/p1" />);
    expect(within(row(/Senior/)).getByRole("link", { name: "Completar" })).toHaveAttribute(
      "href",
      "/projects/p1#costs",
    );
    expect(within(row(/precio/)).getByRole("link", { name: "Completar" })).toHaveAttribute(
      "href",
      "/projects/p1",
    );
    expect(within(row(/periodo previsto:/)).getByRole("link", { name: "Completar" })).toBeVisible();
    expect(within(row(/tope/)).queryByRole("link")).toBeNull();
  });

  it("offers no «Completar» to whoever cannot edit the project", () => {
    renderWithIntl(<TeamNotices notices={ALL} defaultOpen />);
    expect(screen.queryByRole("link", { name: "Completar" })).toBeNull();
  });

  it("shows the assignment behind a notice about people or the period", async () => {
    const onShow = vi.fn();
    renderWithIntl(<TeamNotices notices={ALL} defaultOpen onShow={onShow} />);
    const user = userEvent.setup();
    await user.click(within(row(/Marc Oliva/)).getByRole("button", { name: "Ver" }));
    await user.click(within(row(/caen fuera/)).getByRole("button", { name: "Ver" }));
    await user.click(within(row(/empieza 10 días/)).getByRole("button", { name: "Ver" }));
    expect(onShow.mock.calls).toEqual([["a"], ["b"], ["c"]]);
  });

  it("unchooses from the locked notice, where the choice can be undone", () => {
    renderWithIntl(
      <TeamNotices
        notices={ALL}
        defaultOpen
        unchoose={<button type="button">Quitar la elección</button>}
      />,
    );
    expect(
      within(row(/Equipo bloqueado/)).getByRole("button", { name: "Quitar la elección" }),
    ).toBeVisible();
  });

  it("says a viewer's team is read only, with nothing to undo", () => {
    renderWithIntl(
      <TeamNotices
        notices={[{ kind: "locked", tone: "plain", reason: "viewer" }]}
        unchoose={<button type="button">Quitar la elección</button>}
      />,
    );
    expect(rows()[0]).toHaveTextContent("Solo lectura: tu rol es de lector.");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("speaks English under /en", () => {
    renderWithIntl(<TeamNotices notices={ALL.slice(0, 1)} />, { locale: "en" });
    expect(screen.getByRole("region", { name: "Team notices" })).toHaveTextContent(
      "Senior and Junior have no cost: the scenario cannot be chosen.",
    );
  });
});
