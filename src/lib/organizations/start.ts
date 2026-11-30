/** The ways to start an organization, in the order the form offers them (ADR 0012, ADR 0016). */
export const START_WAYS = ["import", "empty", "adopt"] as const;

export type StartWay = (typeof START_WAYS)[number];
