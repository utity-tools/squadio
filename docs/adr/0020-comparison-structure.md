# 0020. The comparison's structure

- **Status:** accepted
- **Date:** 2026-12-29
- **Amends:** [ADR 0017](0017-visual-identity-v07.md) (2026-12-02 and 2026-12-03),
  [ADR 0019](0019-mobile-first-and-container-queries.md) (rule 3)

## Context

The comparison is a table with a column of line names and a column per scenario. A narrow window
scrolls it sideways with the names fixed (ADR 0017, 2026-12-02). Measured again on 2026-12-29, on a
phone 375 px wide:

- the page itself is 470 px wide, and all of the second scenario but its edge is off the screen;
- the line names take half of the table's room, so one scenario shows at a time, which is no
  comparison;
- «Elegir» and «Abrir» of the other columns are off the screen too (V-01 in
  [the audit](../audits/2026-12-front.md)).

Two or three scenarios have to fit from 320 px up, in one component laid out by its own width (ADR 0019), still a table to a screen reader, with amounts to the cent that never wrap. Three columns of
amounts do not fit in the 286 px a 320 px screen leaves.

Three structures were tried in a throwaway prototype, never merged, with the tests' synthetic plans:
at 320, 375, 768 and 1280 px, two and three scenarios, light and dark, long names, seven-figure
amounts, a category without a rate and no rate access. None overflowed. They differ only while
three columns do not fit. The owner chose the first on 2026-12-29.

## Decision

**Halves with a picker:** while narrow, the baseline faces one other scenario, in two halves; with
three scenarios a picker says which one. With room, every scenario has its column.

- **One table, drawn once, on a CSS grid.** `table` is the grid, its row groups are
  `display: contents` and its rows are subgrids. The container's width changes only the columns'
  template and whether a line's name takes a row of its own or the first column:

  | Container's width | Two scenarios               | Three scenarios                                        |
  | ----------------- | --------------------------- | ------------------------------------------------------ |
  | Under 32 rem      | Two halves, the names above | The baseline and the picked one in halves, names above |
  | From 32 rem       | The same                    | Three columns, the names above                         |
  | From 42 rem       | The names beside            | The same                                               |
  | From 56 rem       | The same                    | The names beside                                       |

- **Its roles are written out** (`table`, `rowgroup`, `row`, `columnheader`, `rowheader`, `cell`),
  since a browser may drop a table's semantics when its `display` changes.
- **The picker is a `Segmented`,** one tab stop with the arrows, named «Escenario que se compara».
  It keeps the picked scenario's id, not its place, and falls back to the first other one when that
  id is gone or has become the baseline, as after a choice. It puts one attribute on the table's
  wrapper, and CSS hides the other column by it. The rows stay on the server, and no script measures
  the width.
- **This is an exception to ADR 0019's rule 3.** The picker shows, and a column hides, only while
  the three do not fit. Nothing is drawn twice, the control that brings the column back is right
  above the table, and a column out of sight is out of the accessibility tree too. It is no
  precedent for hiding a piece without such a control.
- **Folding does not follow the picker.** «Cambios» keeps the lines that change in any
  column, as [the domain says](../domain.md#what-it-shows-first), so its count is the same at every
  width. A line that moves only in the scenario out of sight reads «Sin cambio» in the one in sight.
- **The filter is one small chip, «Cambios»,** on by default; off, every line shows. It replaces the
  switch «Solo lo que cambia» or «Todo» (ADR 0017, 2026-12-02), which took two rows on a phone. How
  many lines it folds is told to a screen reader only. The owner asked for it on 2026-12-29.
- **A figure never wraps, and never leaves its cell.** An amount, its %, its difference and that
  difference's points are each one unbroken piece. When two do not fit side by side, the second goes
  whole to the next line. This includes the verdict: «+16,80 €/h», then «mejor».
- **The names and the leading figure stay in view** while the page scrolls, at every width: each
  column's head holds whether it is the baseline, its name, its ⋯ and its leading figure with the
  difference. The team, the other figure, the margin status and the chips go in a first row, «De un
  vistazo», which scrolls away.
- **A long name takes its column's whole width,** under the line that holds the ⋯, two lines at
  most, hyphenated. A name cut there or in the picker is still heard whole.
- **«Elegir» and «Abrir» go in the column's ⋯ at every width** (ADR 0019, rule 4). This reverses
  «"Elegir" on each column, beside "Abrir"» (ADR 0017, 2026-12-03): one click more on a desk, for one
  trigger per action and a head low enough to stay in view.
- **What each person may see does not change.** Without rate access the heads have a name, and the
  table hours and people. An undetermined figure says what it misses, and its difference which
  column lacks it.

## How it is built

Two pull requests, each complete by itself:

1. **Compare 1, the structure (V-01).**
   - The grid, its roles and widths, the names above or beside, and the picker.
   - Figures as unbroken pieces. They cannot wait for Compare 2: in halves an amount with its % on
     one line would be cut.
   - The sideways scroller goes, and with it the E2E test that scrolls it. The heads stay whole, as
     today, with their two buttons.
   - Tests first: E2E tagged `@phone` with two and three scenarios (no overflow, the picker from the
     keyboard, axe), the pending and no-access cases, and new compared screenshots.
2. **Compare 2, the heads.**
   - The head in two rows: the one that stays in view, and «De un vistazo».
   - The ⋯ with «Elegir» and «Abrir». `ColumnChoice` is opened by the menu (`open`, `onOpenChange`,
     `withButton={false}`), and `returnFocus` is the ⋯ trigger. A choice made still moves the focus
     to the column's head. A chosen column's ⋯ only opens it. A team of no one keeps «Elegir»
     unavailable with its reason, and the blocked dialog still says which rate is missing.
   - The choosing tests go through the menu, and new compared screenshots.

## Alternatives considered

- **Halves that slide:** the baseline fixed and the others sliding under it, the third one peeking.
  It hides nothing and needs no picker. But the sideways scroller keeps the heads from staying in
  view while the page scrolls, and the peek leaves less room for figures and names.
- **Stacked:** each line lists its scenarios one under another, all in view. With three scenarios
  the page is 4,066 px long at 375 px, against 2,239 px, the figures to compare are no longer side by
  side, and every line repeats the scenarios' names.
- **The picker at every width.** It would need no exception to rule 3, but a desk would lose seeing
  three scenarios at once, which is what comparing three is for.
- **Keep the scroller and narrow the names' column.** One scenario would still show at a time.
- **An amendment to ADR 0019.** The decision changes how one screen is built and reverses points of
  ADR 0017, with alternatives of its own: too much for a note under another decision.

## Consequences

- A phone shows a real comparison, and with two scenarios nobody meets the picker.
- On a phone the second and third scenarios are not seen at the same time: comparing them with each
  other means switching.
- The table's markup carries explicit roles, and every new row has to keep them. The tests read the
  table by role, but a browser that drops semantics would not fail them.
- A row's cells follow its columns: a new kind of row needs a cell per scenario, hidden by the same
  rule.

## Amendments

- **2026-12-30 (the page's bar comes back):** built, Compare 2 left the way back to the project at
  the top of a long page. The approved mockup kept the bar always in view, but on a phone the bar and
  the heads together take 29 % of an 812 px screen, against 19 % for the heads alone. The owner chose
  a bar that leaves as the reader goes down and comes back as soon as they go up, at every width.
  - **`ReturningBar` holds it,** for any page with something stuck to its top. A script reads which
    way the page scrolls and the bar's height, and puts one attribute on the page; CSS moves the bar
    and the heads by it, or at once with reduced motion. Without the script, the bar scrolls away.
  - **It also comes back when the keyboard reaches it,** and the controls above the table keep clear
    of it.
  - **In a window under 32 rem high nothing sticks,** neither the bar nor the heads: they would cover
    most of a phone on its side.
  - **The bar is low enough to come back:** its title is «Comparar escenarios» with the project under
    it, and the sentence on how to read the differences moves to the page.
