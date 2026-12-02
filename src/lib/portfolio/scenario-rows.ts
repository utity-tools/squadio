// I-04 (ADR 0017): a project's scenarios as rows. The chosen one goes first; every alternative
// hangs from the scenario it was derived from, under it, however deep it was derived; the others
// keep their order. An alternative whose source is gone, or the chosen one, stands on its own.

export type ScenarioRow<S> = { scenario: S; hangs: boolean };

/**
 * The rows in order. `sources` gives, by an alternative's id, the id of the scenario it was
 * derived from.
 */
export function scenarioRows<S extends { id: string; chosen: boolean }>(
  scenarios: readonly S[],
  sources: ReadonlyMap<string, string>,
): ScenarioRow<S>[] {
  const present = new Set(scenarios.map(({ id }) => id));
  const sourceOf = (scenario: S) => {
    const source = sources.get(scenario.id);
    return !scenario.chosen && source !== undefined && source !== scenario.id && present.has(source)
      ? source
      : undefined;
  };
  const children = new Map<string, S[]>();
  for (const scenario of scenarios) {
    const source = sourceOf(scenario);
    if (source !== undefined) children.set(source, [...(children.get(source) ?? []), scenario]);
  }

  const rows: ScenarioRow<S>[] = [];
  const placed = new Set<string>();
  const place = (scenario: S, hangs: boolean) => {
    if (placed.has(scenario.id)) return;
    placed.add(scenario.id);
    rows.push({ scenario, hangs });
    for (const child of children.get(scenario.id) ?? []) place(child, true);
  };
  const roots = scenarios.filter((scenario) => sourceOf(scenario) === undefined);
  for (const root of [...roots.filter((r) => r.chosen), ...roots.filter((r) => !r.chosen)]) {
    place(root, false);
  }
  // A loop of sources has no root: its scenarios stand on their own, in their order.
  for (const scenario of scenarios) place(scenario, false);
  return rows;
}
