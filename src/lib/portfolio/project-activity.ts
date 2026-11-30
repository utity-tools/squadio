// docs/domain.md, "The project page": a project's activity, put together from what is stored.

/** How many events a project's page lists; each scenario's own history lists the rest. */
export const ACTIVITY_LIMIT = 8;

export type ActivityEvent<Revision, Origin> =
  { kind: "revision"; at: Date; revision: Revision } | { kind: "origin"; at: Date; origin: Origin };

export type Activity<Revision, Origin> = {
  /** Newest first. */
  events: ActivityEvent<Revision, Origin>[];
  /** Whether there are more than the ones listed. */
  more: boolean;
};

/** An alternative first, then the higher number: what came last of one instant. */
const rank = <Revision extends { number: number }, Origin>(
  event: ActivityEvent<Revision, Origin>,
) => (event.kind === "origin" ? Infinity : event.revision.number);

/** The newest events of a project's revisions and alternatives. */
export function projectActivity<
  Revision extends { madeAt: Date; number: number },
  Origin extends { derivedAt: Date },
>(revisions: readonly Revision[], origins: readonly Origin[]): Activity<Revision, Origin> {
  const events: ActivityEvent<Revision, Origin>[] = [
    ...origins.map((origin) => ({ kind: "origin" as const, at: origin.derivedAt, origin })),
    ...revisions.map((revision) => ({ kind: "revision" as const, at: revision.madeAt, revision })),
  ];
  events.sort((a, b) => {
    const newer = b.at.getTime() - a.at.getTime();
    if (newer !== 0) return newer;
    const [first, second] = [rank(a), rank(b)];
    return first === second ? 0 : second - first;
  });
  return { events: events.slice(0, ACTIVITY_LIMIT), more: events.length > ACTIVITY_LIMIT };
}
