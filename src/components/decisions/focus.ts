/**
 * Moves the focus to the first of these elements that can take it, and says whether one did. Every
 * match is tried, since Next.js keeps the pages it leaves, hidden, with the same ids, and a box in
 * a hidden panel cannot take it either.
 */
export function focusFirst(ids: readonly string[]): boolean {
  const targets = ids.flatMap((id) => [
    ...document.querySelectorAll<HTMLElement>(`[id="${CSS.escape(id)}"]`),
  ]);
  for (const target of targets) {
    target.focus();
    if (document.activeElement === target) return true;
  }
  return false;
}
