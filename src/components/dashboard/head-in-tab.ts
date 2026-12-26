/**
 * A card's head on Inicio, inside `HomeSections`: while the card is a tab's panel, the tab already
 * names it, so a head with nothing but the name is not drawn. It still names the card's region.
 */
export const HEAD_IN_TAB = "hidden @3xl/home:flex";

/**
 * The same for a card whose groups have headings of their own: its name is not seen but is still
 * heard, so theirs do not skip a level. Its title takes `TITLE_IN_TAB`.
 */
export const HEARD_IN_TAB =
  "min-h-0 border-b-0 p-0 @3xl/home:min-h-14 @3xl/home:border-b @3xl/home:px-4 @3xl/home:py-2";

/** The same for a head with an action, which stays, as low as the action: its name is only heard. */
export const ACTION_IN_TAB = "min-h-0 py-1 @3xl/home:min-h-14 @3xl/home:py-2";
export const TITLE_IN_TAB = "sr-only @3xl/home:not-sr-only";
