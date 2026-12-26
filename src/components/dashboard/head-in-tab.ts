/**
 * A card's head on Inicio, inside `HomeSections`: while the card is a tab's panel, the tab already
 * names it, so a head with nothing but the name is not drawn. It still names the card's region.
 */
export const HEAD_IN_TAB = "hidden @3xl/home:flex";

/** The same for a head with an action, which stays: only its name is left to be heard. */
export const TITLE_IN_TAB = "sr-only @3xl/home:not-sr-only";
