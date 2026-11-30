import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { ACTIVITY_LIMIT, projectActivity } from "./project-activity";

// docs/domain.md, "The project page": the newest eight of a project's revisions and alternatives,
// newest first, an alternative before a revision of the same instant.

const at = (minute: number) => new Date(Date.UTC(2026, 9, 28, 12, minute));
const revision = (id: string, minute: number, number = 1) => ({ id, number, madeAt: at(minute) });
const origin = (scenarioId: string, minute: number) => ({ scenarioId, derivedAt: at(minute) });

type Merged = ReturnType<
  typeof projectActivity<ReturnType<typeof revision>, ReturnType<typeof origin>>
>;
const names = ({ events }: Merged) =>
  events.map((event) => (event.kind === "revision" ? event.revision.id : event.origin.scenarioId));

describe("projectActivity", () => {
  it("merges revisions and alternatives, newest first", () => {
    const activity = projectActivity([revision("r1", 1), revision("r2", 5)], [origin("alt", 3)]);

    expect(names(activity)).toEqual(["r2", "alt", "r1"]);
    expect(activity.more).toBe(false);
  });

  it("puts an alternative, and then the higher number, first at the same instant", () => {
    const activity = projectActivity(
      [revision("r1", 1, 1), revision("r2", 1, 2)],
      [origin("alt", 1)],
    );

    expect(names(activity)).toEqual(["alt", "r2", "r1"]);
  });

  it("keeps the newest eight and says there are more only past them", () => {
    const eight = Array.from({ length: 8 }, (_, n) => revision(`r${n}`, n));
    expect(projectActivity(eight, []).more).toBe(false);

    const activity = projectActivity(eight, [origin("alt", 30)]);
    expect(names(activity)).toEqual(["alt", "r7", "r6", "r5", "r4", "r3", "r2", "r1"]);
    expect(activity.more).toBe(true);
  });

  it("is empty without revisions or alternatives", () => {
    expect(projectActivity([], [])).toEqual({ events: [], more: false });
  });

  it("is always ordered, and never drops an event newer than one it keeps", () => {
    const minutes = fc.array(fc.integer({ min: 0, max: 59 }), { maxLength: 15 });
    fc.assert(
      fc.property(minutes, minutes, (made, derived) => {
        const { events, more } = projectActivity(
          made.map((minute, n) => revision(`r${n}`, minute, n)),
          derived.map((minute, n) => origin(`a${n}`, minute)),
        );
        const all = [...made, ...derived].sort((a, b) => b - a);
        expect(events.map((event) => event.at.getUTCMinutes())).toEqual(
          all.slice(0, ACTIVITY_LIMIT),
        );
        expect(more).toBe(all.length > ACTIVITY_LIMIT);
      }),
    );
  });
});
