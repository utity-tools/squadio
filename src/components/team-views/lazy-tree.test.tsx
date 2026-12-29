import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { layoutTeam } from "@/lib/layout/compact-layout";
import { assignmentCards } from "@/lib/team-tree/cards";
import { guideHours, guideSpan, guideTeam } from "@/test/guide-team";
import { stubHistory, stubScreen } from "@/test/navigation";
import { stubReactFlowLayout } from "@/test/react-flow";
import { renderWithIntl } from "@/test/render";

import { TeamViews } from "./team-views";

// The other tests draw the canvas at once; these keep it as the app loads it, on demand.
const canvas = vi.hoisted(() => {
  // A phone, when the module is first read: it starts no download of its own.
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  let arrive = () => {};
  const downloaded = new Promise<void>((resolve) => (arrive = resolve));
  return { asked: vi.fn(), downloaded, arrive: () => arrive() };
});

vi.mock("@/components/team-views/editor-width", () => import("@/test/editor-width"));
vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/components/team-tree/team-canvas", async (original) => {
  canvas.asked();
  await canvas.downloaded;
  return original();
});

stubReactFlowLayout();

const layout = layoutTeam(guideTeam);
if (!layout.ok) throw new Error("expected a layout");

const team = guideTeam.map(({ id, reportsTo }) => ({ id, reportsTo }));
const cards = assignmentCards(guideTeam, guideHours, guideSpan);
const last = team.at(-1)!.id;

function open(query: string) {
  stubHistory(`/scenarios/guide${query}`);
  const { nodes } = layout as Extract<typeof layout, { ok: true }>;
  renderWithIntl(
    <TeamViews
      team={team}
      nodes={nodes}
      cards={cards}
      notices={[{ kind: "outsidePeriod", tone: "warn", count: 1, first: last }]}
    />,
  );
}

const frames = async (count: number) => {
  for (let i = 0; i < count; i++) await new Promise((done) => requestAnimationFrame(done));
};

afterEach(() => vi.clearAllMocks());

describe("TeamViews, loading the tree", () => {
  it("does not download the tree on a phone, which opens on the table", async () => {
    stubScreen({ wide: false });
    open("");
    await frames(3);

    expect(screen.getByRole("treegrid", { name: "Tabla del equipo" })).toBeInTheDocument();
    expect(canvas.asked).not.toHaveBeenCalled();
  });

  it("holds the tree's place while it downloads, and focuses the asked node once drawn", async () => {
    stubScreen({ wide: true });
    open("?view=tree");
    expect(document.querySelector("[data-team-placeholder]")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Ver" }));
    // Longer than the frames a drawn canvas needs for a new node.
    await frames(20);
    canvas.arrive();

    await vi.waitFor(() =>
      expect(document.querySelector(`[data-assignment="${last}"]`)).toHaveFocus(),
    );
    expect(document.querySelector("[data-team-placeholder]")).not.toBeInTheDocument();
  });
});
