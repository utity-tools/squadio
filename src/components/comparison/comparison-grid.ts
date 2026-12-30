import { cn } from "@/lib/utils";

// ADR 0020: the comparison is one table on a CSS grid, whose rows are subgrids. Only the columns'
// template and the place of a line's name follow the width of its container, `@container/comparison`.

/** How many scenarios the comparison holds. */
export type Count = 2 | 3;

/** A row, on the table's columns; its cells follow one another. */
export const ROW = "col-span-full grid grid-cols-subgrid";

/**
 * The heads, which stay in view while the lines scroll under them. Not in a short window, as a phone
 * on its side or a page zoomed in: they would cover most of it (WCAG 2.4.11).
 * They step down while the page's bar is back (`ReturningBar`), at its pace.
 */
export const HEADS =
  "top-0 z-raised bg-card transition-[top] duration-(--duration-layout) ease-snappy group-data-bar/returning:top-(--bar-height) motion-reduce:transition-none [@media(min-height:32rem)]:sticky";

/** Two scenarios always fit, in halves; three from 32 rem. With more room, the names go beside. */
export const TABLE: Record<Count, string> = {
  2: "grid grid-cols-2 @2xl/comparison:grid-cols-[11rem_repeat(2,minmax(0,1fr))]",
  3: "grid grid-cols-2 @lg/comparison:grid-cols-3 @4xl/comparison:grid-cols-[11rem_repeat(3,minmax(0,1fr))]",
};

/** A line's name: a row of its own over the figures, or the first column. */
export const NAME: Record<Count, string> = {
  2: "col-span-full px-3 pt-3 @2xl/comparison:px-4 @2xl/comparison:col-span-1 @2xl/comparison:border-e @2xl/comparison:border-b @2xl/comparison:py-3",
  3: "col-span-full px-3 pt-3 @2xl/comparison:px-4 @4xl/comparison:col-span-1 @4xl/comparison:border-e @4xl/comparison:border-b @4xl/comparison:py-3",
};

/** The names' own head: only heard while they have no column. */
export const CORNER: Record<Count, string> = {
  2: "sr-only @2xl/comparison:not-sr-only @2xl/comparison:border-e @2xl/comparison:border-b",
  3: "sr-only @4xl/comparison:not-sr-only @4xl/comparison:border-e @4xl/comparison:border-b",
};

/** The baseline's shade, once its column stands apart from the names. */
const SHADE: Record<Count, string> = {
  2: "@2xl/comparison:bg-subtle",
  3: "@4xl/comparison:bg-subtle",
};

/** Of three, the column that does not face the baseline hides until the three fit. */
const FACED: Record<number, string> = {
  1: "group-data-[faced=2]/faced:hidden @lg/comparison:group-data-[faced=2]/faced:block",
  2: "group-data-[faced=1]/faced:hidden @lg/comparison:group-data-[faced=1]/faced:block",
};

/**
 * A scenario's cell, its head included, by its column's place: 0 is the baseline. A word longer
 * than it breaks, as the card cuts what sticks out; its figures are whole pieces, which do not.
 */
export const cellClass = (index: number, count: Count) =>
  cn(
    "min-w-0 border-b px-3 wrap-anywhere @2xl/comparison:px-4",
    index === 0 ? SHADE[count] : "border-s",
    count === 3 && FACED[index],
  );
