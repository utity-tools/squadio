/** How many weeks a bench card shows (E-05). */
export const STRIP_WEEKS = 12;

/**
 * Which of the scenario's weeks a bench card shows, as `weeks.slice(from, to)`: twelve, starting at
 * the first week that has not ended by `day` (the one holding it, or the first one before the
 * scenario begins), and its last twelve once it is over or about to be. A shorter scenario shows
 * every week. Dates are `YYYY-MM-DD`, so they compare as strings. The full list stays one click
 * away.
 */
export function stripWindow(
  weeks: readonly { readonly start: string; readonly end: string }[],
  day: string,
): { from: number; to: number } {
  const size = Math.min(weeks.length, STRIP_WEEKS);
  const open = weeks.findIndex((week) => day <= week.end);
  const wanted = open >= 0 ? open : weeks.length;
  const from = Math.max(0, Math.min(wanted, weeks.length - size));
  return { from, to: from + size };
}
