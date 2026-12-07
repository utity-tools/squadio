# Design brief: the scenario canvas

What the main screen of Squadio shows and how it behaves: the read-only canvas of v0.1, shaped so
the drag-and-drop editing of v0.2 fits later without a redesign. It is the input for the visual
proposal and for the `feat/scenario-read-page` slice. Terms follow the [glossary](../glossary.md);
the numbers follow [domain.md](../domain.md).

> **Chosen direction:** A · Ledger rail, chosen by the owner on 2026-10-21 (see
> [Visual directions](#visual-directions)).

## Goals and limits

- **One screen, one scenario.** `/scenarios/[id]` shows one scenario of one project: its team tree
  and, for users with rate access, its cost, revenue and margin.
- **Read-only in v0.1.** Nothing is edited, but every element already has the place its v0.2 action
  will need (see [What changes in v0.2](#what-changes-in-v02)).
- **Structure, not people** ([ADR 0003](../adr/0003-structure-not-people.md)). Nodes show roles,
  categories, allocation and hours. Money is shown per category and per scenario, never per person.
- **The money is not there, not hidden** ([ADR 0005](../adr/0005-rate-access-in-the-database.md)).
  Without rate access the server sends no money at all, so the layout must look complete without it,
  not like a page with blanks.
- **Desktop first.** Editing is desktop-only; on narrow screens the page is read-only anyway, and
  the table view is the default below `md`.

## Screens

There is one route with two views of the same data, plus the summary.

### 1. Header

| Element          | Content                                                                                      |
| ---------------- | -------------------------------------------------------------------------------------------- |
| Breadcrumb       | Organization › Project (client) › Scenario; Organization from v0.5 (no table yet)            |
| Scenario name    | With a "Chosen" badge when it is the chosen scenario (rates frozen, rule b)                  |
| Pricing model    | "Fixed price" or "Time and materials"                                                        |
| Project span     | First assignment start – last assignment end, and the working days in between                |
| View switch      | "Tree" / "Table", a segmented control (`radiogroup`); the choice is in the URL               |
| Theme            | System, light, dark                                                                          |
| Save and history | Save state, undo and redo, right-aligned before the theme (v0.2); absent in v0.1, not greyed |

### 2. Tree view (the canvas)

The team tree built from "reports to", drawn with React Flow and the compact layout of
[ADR 0008](../adr/0008-simulator-interaction-stack.md): the root (normally the project manager) on
top; a node with more than two leaf children stacks those leaves in one column, with edges entering
from the left. Fits a 25-person team at about 66% zoom.

- **Node card** (fixed width, about 240 px, so the layout stays a pure function of the tree):
  - Line 1: project role ("Tech lead") — or the category when the role is empty.
  - Line 2: the person's name, or **Open role** with a dashed border and a distinct icon.
  - Line 3: category chip.
  - Line 4: allocation % and weekly hours ("50% · 20 h/wk"), dates when they differ from the
    project span.
  - Footer: effective hours for the assignment ("520 h effective"), nominal hours in the tooltip
    and in the table.
  - **No money on nodes.** A node is a person or a role; money stays on categories.
- **Canvas controls:** zoom in, zoom out, fit view, as buttons with names. React Flow's attribution
  stays (hiding it needs a paid plan).
- **Selection:** clicking or focusing a node highlights it and its path to the root, and selects the
  same row in the table view. In v0.1 there is no side panel; the tooltip is enough.

### 3. Table view (the accessible view)

The same team as an ARIA `treegrid`: one row per assignment, indented by depth, rows expand and
collapse. It is a first-class view, not a fallback: it is the default on narrow screens and the
one screen readers get.

From v0.7 (E-07, ADR 0017) it has four columns, the same for everyone:

| Column          | Shows                                                                     |
| --------------- | ------------------------------------------------------------------------- |
| Team            | The role; who fills it (or "Open role") and the category; the row's flags |
| Allocation      | Allocation %                                                              |
| Dates           | Start – end, or "The whole project"                                       |
| Effective hours | The assignment's effective hours                                          |

Where the team can be edited, a last column holds the row's "…" menu button. The indent and the
row's level say whom it reports to; weekly and nominal hours live in "Edit…" and on the tree's
card. The flags (missing cost, dates outside the planned period, over-allocation) sit under the
person, one line each.

The table has no money column either: per-category cost lives in the summary. Footer row: how many
people and open roles, and the total of effective hours.

Below 42 rem of its own width each row lays out as a card, with the same keys; the table never
scrolls sideways.

### 4. Summary (cost, revenue and margin)

Only rendered with rate access. Without it, its place shows the hours summary (see
[States](#states)).

- **Headline:** net margin % and net margin €, with the **margin status**: green at or above the
  target, amber below it, red with a negative net margin, none without revenue. Status is a
  coloured badge **with an icon and a word** ("On target", "Below target", "Loss"), never colour
  alone. The target margin is shown next to it ("target 25%").
- **Completeness**, next to the rail's title: "Complete · 9 of 9 lines", or "Partial · 6 of 9
  lines" while some line is Pending. A margin whose % does not apply still has its amount, so it
  counts.
- **Margin bar**, under the headline: revenue split into total cost and net margin, with a mark at
  the target, and a legend in words ("Total cost 68.3% · Target 25% · Margin 31.7%"), since the bar
  is drawn for the eye only. The cost share is what the net margin leaves; on a loss the bar is all
  cost. No bar without revenue or with a pending margin.
- **Key figures:** effective rate (€/h), effective hours and the team ("3 + 1 open role"). Revenue
  and total cost are the statement's first and last costs, so the rail does not repeat them.
- **Statement** ("Profit and loss"), each line rounded once as the engine returns it: revenue,
  staff cost, each extra cost, direct cost (subtotal), direct margin (with %), overhead (with its
  %), buffer (with its %), total cost (subtotal), net margin (with %).
- **Staff cost by category:** one line per category in the scenario with effective hours, cost per
  hour and cost. The small-category warning (rule j) sits on this line.
- **T&M budget cap:** when set and exceeded, a warning with revenue versus cap (`budgetCapExceeded`).
- Numbers use tabular figures, right-aligned, formatted by next-intl (`es-ES`: `139.791 €`,
  `30,1 %`). The summary shows whole euros; the engine's cents stay in the data and appear where
  exact figures matter (tooltips, a future export). This is formatting only, never a second rounding
  in the calculation. CLDR does not group four-digit numbers in Spanish (`5967 €`, not `5.967 €`);
  that is correct, not a bug.

Guide case, as the mockups show it (fixed price 200,000 €, 1 April to 29 September 2027):

| Line                                 |                  Amount |
| ------------------------------------ | ----------------------: |
| Staff cost (2,437.5 effective hours) |               105,318 € |
| Cloud                                |                 5,967 € |
| Direct cost                          |               111,285 € |
| Overhead (15%)                       |                15,798 € |
| Buffer (10%)                         |                12,708 € |
| Total cost                           |               139,791 € |
| Direct margin                        |        88,715 € (44.4%) |
| Net margin                           | 60,209 € (30.1%), green |
| Effective rate                       |               82.05 €/h |

### 5. The revision page (v0.7)

A revision's page has the editor's frame, read only ([ADR 0017](../adr/0017-visual-identity-v07.md)):

- **Bar:** "Plan A · Revision 1" (the page's heading), a link to a newer revision when there is
  one, then the actions: open the scenario and propose an alternative as icons from `lg`, "Choose
  this revision" as the only primary one, and the panel's toggle.
- **Team:** the same tree and table as the editor, with nothing to edit and no bench.
- **Card**, in the right panel: the organization (from `lg`), the project and the scenario, the
  revision's number with its "Chosen revision" chip, who made it, when and why, that it is read
  only, a newer or another chosen revision when there is one, and tabs for the result and the
  scenario's history, which marks this revision.
- **Choosing** asks first with a merge box: a verdict, then six areas (team, rates, load, extra
  costs, project conditions, costing rules), each unchanged or with what changed. A change warns
  and never blocks. A check that failed shows no area, so nothing passes unchecked. Then the focus
  goes to the chip, or to the bar's heading while the panel is hidden.

## Data each element needs

The server builds one of two payloads (ADR 0005: the app does not send what the user cannot see).
Everything in the open payload comes from open tables; the restricted payload is computed by
`calculateScenario` and only exists with rate access.

| Element                                  | Source                                                       | Payload    |
| ---------------------------------------- | ------------------------------------------------------------ | ---------- |
| Organization, project name, client       | Organization, Project                                        | Open       |
| Pricing model (fixed or T&M)             | Project                                                      | Open       |
| Scenario name, chosen                    | Scenario                                                     | Open       |
| Node: role, person, category, reports to | Assignment, Person, Category                                 | Open       |
| Allocation, weekly hours, dates          | Assignment                                                   | Open       |
| Nominal and effective hours              | Calendar + Config (current Config, see note)                 | Open       |
| Project span, working days               | Assignments + calendar                                       | Open       |
| Price, budget cap                        | ProjectPricing                                               | Restricted |
| Every result line, margins, status       | `calculateScenario` over CategoryRate, CostConfig, ExtraCost | Restricted |
| Effective rate                           | `calculateScenario`                                          | Restricted |
| Target margin                            | CostConfig                                                   | Restricted |
| Staff cost by category, cost per hour    | `calculateScenario` (`staffCostByCategory`)                  | Restricted |
| Missing rate warning (rule k)            | `calculateScenario` (`missingRate`)                          | Restricted |
| Missing price warning (rule l)           | `calculateScenario` (`missingPrice`)                         | Restricted |
| Small-category warning (rule j)          | Active people per category (`src/lib/rates`)                 | Restricted |
| Extra cost labels                        | ExtraCost                                                    | Restricted |

Note: before v0.5's slice 6, without rate access, a chosen scenario's effective hours used the
current Config, since its FrozenCostConfig was restricted. The hours could differ slightly from
what a manager saw after Config changes. Since slice 6 they come from the chosen revision's open
part, and the tables are gone (slice 6c).

The headcount behind rule j is not money, but the warning only matters next to a cost, so it ships
in the restricted payload.

## States

| State                       | Who sees it | What the screen does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Full** (rate access)      | Rate access | Tree or table + summary with status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **No rate access**          | Without it  | No euro sign anywhere. The summary place shows **team and hours**: people, open roles, nominal and effective hours, project span. No locked padlocks, blurred numbers or "upgrade" hints: nothing suggests a hidden figure. A single neutral line says costs are visible to people with rate access                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Missing rate** (rule k)   | Rate access | A partial result ([domain.md](../domain.md#partial-results)): a warning names the categories without a rate. Every line that does not need those rates keeps its amount; the others say **"Undetermined" and what they miss** ("No rate: QA"), never 0 €. The headline's net margin is undetermined, with no status. A subtotal of the determined lines is never shown as a total. In T&M revenue is undetermined too, and the budget cap is not judged. Nodes of those categories carry a small warning marker in both views                                                                                                                                                                                                    |
| **Missing price** (rule l)  | Rate access | A fixed-price project without a price: a partial result, as with a missing rate. A warning says the project has no price; every cost that does not depend on revenue keeps its amount, and revenue, margins and the effective rate (not applicable without effective hours) say "Undetermined" and "No price", never a revenue of 0 €. With a missing rate too, both warnings show and each line names everything it misses                                                                                                                                                                                                                                                                                                      |
| **Small category** (rule j) | Rate access | A warning icon with text ("Small category: its rate can reveal a salary") on that category's line in "Staff cost by category". The cost is still shown. Nothing on the nodes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Empty scenario**          | Everyone    | No assignments: the canvas shows a card with the logo's squares, the first one to add, and a short explanation ("This scenario has no team yet": drag someone from the bench, starting with whoever leads the project). It offers "Add to team…" and is the first drop target. With rate access the rail says the net margin shows up once someone is on the team: no statement of zeros, no status, no bar. A fixed price shows its revenue (or the Missing price state); time and materials says its revenue comes from the team's hours. "Choose scenario" stays in the header but cannot act: next to it, "It can be chosen once someone is on the team" (the server refuses it in v0.3, when docs/domain.md gains the rule) |
| **Open roles**              | Everyone    | Dashed node with "Open role", the category and the allocation. They count for hours and cost like any assignment. Summary shows "N open roles"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **No revenue**              | Rate access | T&M with sell rate 0, for example: margin % says "Not applicable" with why (no revenue); no status unless the net margin is negative (then red). Without effective hours the effective rate is not applicable either                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Budget cap exceeded**     | Rate access | Amber warning in the summary: revenue versus cap. It is not the margin status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Chosen scenario**         | Everyone    | "Chosen" badge. With rate access, a note that the rates are those of its chosen revision. Status is still judged against the current target (rule b)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Loading**                 | Everyone    | Suspense skeletons with the final layout's shape (header, canvas, summary), so nothing jumps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Not found / no access**   | Everyone    | Next.js `not-found` with a link back; never a page that says the scenario exists. The skeleton has already streamed when the scenario turns out missing, so the status is 200 with `noindex`, not 404                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

Warnings follow one pattern everywhere: icon, short title, one line of explanation, in the warning
colour with its contrast checked. Status and warnings are announced to screen readers as text,
not conveyed by colour.

## Keyboard and focus

- **Tab order:** header → view switch → "Add to team…" (v0.2, where the team can be edited) →
  canvas (or table) → summary. One tab stop for the whole tree; arrows move inside it (roving
  `tabindex`). From v0.7 the bench docks under the team from `lg` and follows it: view switch →
  canvas (or table) → bench, whose row ends with "Add to team…" → summary (ADR 0017).
- **Tree view:** ↑ parent, ↓ first child, ← / → previous and next sibling, Home root, Enter opens
  the node's menu (v0.2: "Edit…", "Add a report…", "Move to…", "Remove from the team"), Escape closes it and
  returns focus to the node. A "…" button on the node opens it for the pointer. Focused node
  scrolls into view. `+`, `-` and `0` zoom and fit.
- **Table view:** WAI-ARIA treegrid keys: ↑ ↓ rows, → expand or enter cells, ← collapse or go to
  parent, Home / End. Enter on a row or one of its cells opens the row's menu (v0.2); a right click
  opens it for the pointer.
- **Focus ring:** 2 px outline with offset, visible on every surface in both themes (≥ 3:1 against
  the canvas and the node).
- **Switching views keeps the selection:** the node focused in the tree is the row focused in the
  table, and the reverse.
- **Focus manager (v0.2):** after an add, an edit or a move, focus goes to the assignment it touched; after
  a remove, to its manager, or to the first node, or to the empty team's "Add to team…". Undo and
  redo follow the same rule. A step taken from the menus and dialogs, or while focus is in the
  team, moves focus; one taken from the header's buttons only selects, and focus stays on the
  button. A cancelled dialog gives focus back to where it was opened from. Selection and focus
  survive the first save, which renames every id and moves the page to the visitor's copy.
- **Reduced motion:** no tweens on re-layout; v0.1 has none anyway.

## Themes and contrast

- Light and dark themes from the shadcn tokens, following the system with a manual override.
- **Contrast targets:** text 4.5:1, large text and UI components (borders of open roles, icons,
  focus ring, status badges) 3:1, in both themes, checked with axe in E2E.
- **The spike's trap:** shadcn's default `muted-foreground` on `muted` is 4.34:1 in light and fails
  AA. Secondary text never sits on `muted` with the default token: either darken
  `muted-foreground` (about `oklch(0.50 0 0)` or darker in light) or keep secondary text on
  `background` / `card` only. The mockups list each token pair they use with its ratio.
- **Status colours** (green, amber, red) are new tokens (`--status-ok`, `--status-warn`,
  `--status-bad`) each with a foreground pair, defined for both themes and never the only signal.
  Since [ADR 0014](../adr/0014-visual-identity.md) each is a fill (3:1) with a `--status-*-text`
  for words (4.5:1), next to the brand colour and its own pair.
  `--status-bad` is the only red, and `--input`, a control's border, reaches 3:1 too
  ([ADR 0017](../adr/0017-visual-identity-v07.md#amendments)).
- Canvas background: a subtle dot grid, lighter than any border. Plain node borders are decoration
  (the card has a shadow too); the dashed border of an open role carries meaning, so it keeps 3:1
  against the canvas.

## Text and locale

- Every string goes through next-intl, including aria labels, tooltips, empty states and the
  status words. Spanish (`es`) and English (`en`) message files from the start.
- Numbers, money, percentages and dates use next-intl's formatters with the locale; money from
  integer cents, percentages from basis points. No string concatenation for figures.
- Pluralised counts ("1 open role", "3 open roles") through ICU messages.
- Names in mockups, seeds and screenshots are synthetic.

## What changes in v0.2

v0.1 must leave room for these without moving anything:

| v0.2 feature                  | What v0.1 reserves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bench** (left panel)        | From v0.7 a dock under the team from `lg`, as wide as it: only its row of filters peeks out, and it rises over the canvas on hover, on keyboard focus or with its handle (ADR 0017). Until then, a 12 rem left column from `xl`, hidden below it so the table keeps every column (v0.2): a search, a category filter and, by category, a dashed "Open role" card first (hidden while a name is searched) and the active people, each with today's occupancy as a percentage and a bar, over-allocation in words beside an icon, and "On the team". At 200% browser zoom a 1280 px screen is below `xl` and hides it: a known limitation until slice 5 lists the people in "Add to team…". The summary is never on the left |
| **Drag from bench to canvas** | A mouse drags a whole bench card, a finger its grip at the left edge, so the bench still scrolls by touch; people already on the team have no grip. A label with the name follows the pointer. A node that takes the drop gets the drop-target style (primary border and tint); the canvas, or the empty state, gets a primary outline and puts the person at the top. Escape cancels. The drop adds with the defaults of "Add to team…", without a dialog                                                                                                                                                                                                                                                                 |
| **Move inside the tree**      | Node cards have a grip area at the left edge and a "…" menu button top-right, both only where the team can be edited. Dragging by the grip moves the assignment under the node it is dropped on, or to the top on the canvas, only where "Move to…" would; the card being dragged gets a dashed primary border, never a fade, which would fail contrast                                                                                                                                                                                                                                                                                                                                                                    |
| **Keyboard parity**           | "Edit…" / "Add a report…" / "Move to…" / "Remove" live in the node's menu; Enter on a focused node opens it. The table rows get the same menu. "Edit…" changes the project role, who fills the role (a person of its category, or nobody), allocation, weekly hours (comma or point) and dates, never the category                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Undo / redo**               | Header slot right-aligned, with ⌘Z / ⇧⌘Z (Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y elsewhere). A live region says the new net margin (the effective hours without rate access) after each step, after what it did for an add, a remove, a move or an edit ("Tech lead leaves the team."), and why a refused step was refused                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Live recalculation**        | The net margin and the key figures animate their change with Motion (count, not bounce); other lines and reduced motion swap instantly                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Optimistic locking**        | A save state indicator in the header ("Saved", "Saving…", "Changed elsewhere — reload")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Choose scenario**           | A primary action in the header, rate access only. Its dialog asks "Choose «Plan A» for Customer portal?", lists what choosing does (freezes its categories' cost and sell rate and the cost settings, locks the team, makes its people count as busy) and shows the net margin it commits to with its status                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Comparison (v0.3)**         | The summary is a self-contained component that can be placed two or three times side by side                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## Open questions

1. ~~**Staff cost by category.**~~ Decided in [domain.md](../domain.md#staff-cost-by-category):
   the engine returns one result line per category (`staffCostByCategory`), each rounded once, and
   staff cost is their sum; the cost per hour is rounded for display only.
2. ~~**Rule j's branch.**~~ Merged: a category with 1 or 2 active people in the organization
   carries the warning ([Small categories](../domain.md#small-categories)).
3. ~~**Locale default.**~~ Decided by the owner on 2026-10-21: `es` by default with no prefix
   (`/scenarios/…`), `en` under `/en/…`; the README screenshots are in `en`. The URL alone picks
   the locale.

## Visual directions

Three directions, published as interactive HTML mockups (private artifact, shared with the owner):
<https://claude.ai/artifact/FfEXg6yfok6xs8CargtT8A>. Each one renders in light and dark, in every
state above, in tree and table view, with a toggle that outlines the slots reserved for v0.2, and a
table of measured contrast ratios for its tokens. All pairs pass (text 4.5:1, UI 3:1) in both
themes. The data is the guide case; the open-role state adds a Junior Developer at 50%, which takes
the net margin to 23.7%, below the 25% target (amber).

| Direction            | Layout                                                                                                                             | For                                                                                                | Against                                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **A · Ledger rail**  | Tree in the centre, summary in a fixed right rail read top to bottom like a statement; zinc neutrals                               | Closest to stock shadcn; leaves the left free for the v0.2 bench; v0.3 compares rails side by side | Takes about 330 px from the canvas                                                                                                  |
| **B · Figures band** | A band of key figures over a full-width canvas; result lines and categories in a strip below; cool slate                           | Widest canvas; figures before the team                                                             | The band needs a second design without rate access; the strip falls below the fold on 13" laptops; comparison needs another pattern |
| **C · By category**  | Each category has a colour and a monogram, repeated on nodes, legend and a stacked cost bar; status pill in the header; warm stone | Makes "cost per category, never per person" visible; monograms work without colour                 | Five category hues per theme to keep at 3:1; breaks down past about 8 categories; more custom design                                |

**Chosen: A · Ledger rail** (owner, 2026-10-21). The tree takes the centre, the summary lives in a
fixed right rail, and the left column stays free for the v0.2 bench. Its tokens are stock shadcn
zinc with two changes: a darker `muted-foreground` that passes AA on `muted`, and the three status
token pairs. B and C stay here as the record of what was considered.
