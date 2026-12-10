// The landing's «Novedades»: the last four versions, newest first. Each is published on the day
// of its GitHub release, or in progress while it has no date; its title and text are messages
// (Landing.changelog.<key>). The release that publishes a version gives it its date here.

export type Release = {
  version: string;
  /** The key of its title and text in Landing.changelog. */
  key: "v07" | "v06" | "v05" | "v04";
  /** The day of its GitHub release, ISO; null while it is in progress. */
  published: string | null;
};

export const RELEASES: readonly Release[] = [
  { version: "v0.7", key: "v07", published: null },
  { version: "v0.6", key: "v06", published: "2026-11-26" },
  { version: "v0.5", key: "v05", published: "2026-11-25" },
  { version: "v0.4", key: "v04", published: "2026-11-19" },
];

export const releaseStatus = ({ published }: Pick<Release, "published">) =>
  published === null ? "inProgress" : "published";

/** The decisions in docs/adr, which the principles count; a test keeps it in step. */
export const DOCUMENTED_DECISIONS = 19;
