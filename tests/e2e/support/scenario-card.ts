import { type Page, expect } from "@playwright/test";

import { expectHydrated } from "./hydration";

// ADR 0017: the scenario's card on the right holds its result, its history and its details in
// tabs, and opens on the result. A page that moves to the visitor's copy opens on it again.

/** The card: organization, project, name, terms and its decision box, then the tabs. */
export const scenarioCard = (page: Page) => page.locator("#scenario-card");

/**
 * The card's decision box: where the scenario stands, why, and its choice (ADR 0017). Only the
 * shown one: Next.js keeps the pages it leaves, hidden, with the same ids.
 */
export const decisionBox = (page: Page) => page.locator("#scenario-decision:visible");

/** A revision's decision box: chosen, read only or without a team, and its choice (I-08). */
export const revisionDecision = (page: Page) => page.locator("#revision-decision:visible");

/** The «Historial» tab's timeline: the scenario's revisions, newest first, then its origin. */
export const historyTimeline = (page: Page) => page.getByRole("list", { name: "Historial" });

/** The timeline's steps, newest first. */
export const historySteps = (page: Page) => historyTimeline(page).getByRole("listitem");

/** Opens the card's «Historial» tab, where the scenario's history is a timeline. */
export async function openHistory(page: Page) {
  await openTab(page, "Historial");
}

/**
 * Opens the card's «Resultado» tab. Next.js keeps a page it leaves, so coming back to the editor
 * finds the tab it was left on.
 */
export async function openResult(page: Page) {
  await openTab(page, "Resultado");
}

/** Opens the card's «Equipo» tab, which it has while the editor is narrow, as on a phone. */
export async function openTeam(page: Page) {
  await openTab(page, "Equipo");
}

/** Unfolds the team's notices, which fold into one line when there are several. */
export async function openNotices(page: Page) {
  const fold = page.getByRole("button", { name: /^\d+ (avisos|notices)\b/ });
  await expectHydrated(fold);
  if ((await fold.getAttribute("aria-expanded")) === "false") await fold.click();
  await expect(fold).toHaveAttribute("aria-expanded", "true");
}

async function openTab(page: Page, name: string) {
  const tab = page.getByRole("tab", { name });
  await expectHydrated(tab);
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}
