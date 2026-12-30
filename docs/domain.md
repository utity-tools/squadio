# Domain: the cost model

How Squadio turns a scenario into cost, revenue and margin. This file is the specification: change
it first, then the code. Terms are defined in the [glossary](glossary.md); the reasoning behind the
model is in [ADR 0002](adr/0002-cost-model.md).

## The calculation

All of it is one pure function per scenario in `src/lib/costing`,
`calculateScenario(scenario, rates, costSettings, targetMargin)`. It saves nothing: it returns the
result and the UI renders it. A result line it cannot compute because data is missing is
undetermined, never 0 ([Partial results](#partial-results)).

- `rates` give each category a sell rate and an exact cost per hour: the fully loaded annual cost
  over net annual hours, or the manual cost per hour when one is set. A derived cost per hour is
  never rounded to cents, since that would break "rounded once per result line" and the first
  invariant (71,120 € / 1,550 h is 45.8838… €/h, and 45.88 € × 1,550 h is 71,114 €). For a scenario
  that is not chosen they come from the current CategoryRates and Config's net annual hours.
- `costSettings` holds the overhead %, the buffer % and the availability factor. For a scenario that
  is not chosen they come from the current CostConfig (or the project's overrides in
  ProjectPricing) and Config.
- `targetMargin` always comes from the current CostConfig: no revision stores it (rule b).
- `scenario` carries its assignments, its extra costs, the project's pricing model and price
  (from ProjectPricing) and the project's planned period, if any.

A chosen scenario is not costed: from v0.5's slice 6 it is read from its chosen revision, which
stores its inputs and its result ([Revisions](#revisions)). The engine costs scenarios that are not
chosen, and revisions when they are made. Before slice 6 a chosen scenario was costed from its
frozen rows (FrozenRate, FrozenCostConfig), in the same shape as the current values.

## Entities

Every entity but Organization belongs to one organization and carries its `organization_id`; the
database keeps organizations apart ([ADR 0004](adr/0004-tenant-isolation-with-rls.md)). Money lives
only in the entities marked **Restricted**, which users without rate access cannot read at all
([ADR 0005](adr/0005-rate-access-in-the-database.md)): the rest describe structure and hours.

| Entity           | Key fields                                                                                                                                                        | Notes                                                                                                                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Organization     | id, name, example                                                                                                                                                 | The tenant. Better Auth's `auth.organization` since v0.3 ([ADR 0012](adr/0012-sign-in-and-membership.md)); every tenant table's `organization_id` references it, without a cascade (migration 0009). `example` marks one adopted from a visitor's copy |
| Config           | net annual hours (1,550, whole hours), default weekly hours (40)                                                                                                  | One per organization. The holiday calendar is the national one in v1, a code constant (rule h)                                                                                                                                                         |
| CostConfig       | overhead %, buffer %, target margin %                                                                                                                             | One per organization. Restricted. The target margin may be negative: a project taken at a loss on purpose                                                                                                                                              |
| Category         | id, name                                                                                                                                                          | Its money lives in CategoryRate                                                                                                                                                                                                                        |
| CategoryRate     | category, gross annual salary (or monthly × number of payments), social security % (31%), other yearly costs, manual cost per hour?, sell rate                    | One per category. Restricted. Cost per hour is derived unless set manually. The monthly form is input only, stored as the annual salary                                                                                                                |
| Person           | id, name, category, weekly hours, area?, active                                                                                                                   | No individual salary. Everyone reads people; only users with rate access write them, since a write moves rule j's count                                                                                                                                |
| Project          | id, name, client, pricing model (fixed or T&M), planned start?, planned end?, description?                                                                        | Its money lives in ProjectPricing. The planned period has both dates or neither (v0.3, [Planned period](#planned-period)); the description is 1 to 500 characters and not blank                                                                        |
| ProjectPricing   | project, price, overhead %?, buffer %?                                                                                                                            | One per project. Restricted. Empty overrides fall back to CostConfig                                                                                                                                                                                   |
| Scenario         | id, project, name, chosen, version                                                                                                                                | `version` provides optimistic locking; choosing and unchoosing move it on too. A chosen one points at one of its revisions (rule b). For a derived alternative, the revision it came from and its author                                               |
| FrozenRate       | scenario, category, fully loaded annual cost or manual cost per hour, sell rate                                                                                   | Written when a scenario was chosen, before v0.5's slice 6; dropped in slice 6c (migration 0017). Restricted                                                                                                                                            |
| FrozenCostConfig | scenario, overhead %, buffer %, net annual hours, calendar working hours                                                                                          | One per scenario chosen before v0.5's slice 6, written with its FrozenRates; dropped with them in slice 6c. Restricted                                                                                                                                 |
| Revision         | id, scenario, number, made at, author?, why, rules version, commit, open part                                                                                     | v0.5. Never updated. The open part is a JSON snapshot of the team and its hours, without money ([Revisions](#revisions))                                                                                                                               |
| RevisionMoney    | revision, restricted part                                                                                                                                         | v0.5. One per revision, never updated. Restricted. A JSON snapshot of rates, settings, price, planned period, extra costs and result, in cents and basis points                                                                                        |
| Assignment       | id, scenario, category, person?, project role, reports to?, weekly hours, allocation %, start date, end date                                                      | No person = open role. `reports to` builds the team tree; deleting an assignment clears `reports to` on those that pointed to it                                                                                                                       |
| ExtraCost        | id, scenario, label?, kind (fixed, recurring, percentage), amount (fixed, recurring) or percentage with its base (staff cost or revenue), dates? (recurring only) | Belongs to the scenario: another team may need different infrastructure. Restricted                                                                                                                                                                    |

## Formulas

Cost per hour of a category:

```math
\text{costPerHour} = \frac{\text{grossSalary} \times (1 + \text{socialSecurity}) + \text{otherCosts}}{\text{netAnnualHours}}
```

The numerator is the fully loaded annual cost. Derived from a CategoryRate it is rounded once to the
cent, half away from zero, since the engine takes it in integer cents (a 31.17% social security on
41,333.33 € gives 12,883.598… €); the template values give whole euros, so there it moves nothing.
The cost per hour itself is never rounded.

Availability factor, derived from Config and the calendar, never typed in:

```math
\text{availability} = \frac{\text{netAnnualHours}}{\text{calendarWorkingHours}} \approx 0.76 \text{ to } 0.78
```

```math
\text{calendarWorkingHours} = \text{workingDays}(\text{reference year}) \times \frac{\text{defaultWeeklyHours}}{5}
```

Calendar working hours are those of a full-time week over a whole year of the national calendar,
never computed per assignment. The engine takes them as an input in `costSettings`, so which year is
the reference is decided where Config's availability is derived, not in the engine: the year of
the scenario's earliest assignment start, so a scenario is costed with the calendar of the year it
runs in. A scenario without assignments has no hours, and the factor then moves nothing. With the
national calendar of rule h a year has about 254 working days (2,032 hours, an availability of
0.763); the guide case sets 1,984 hours instead (248 working days × 8 hours, an availability of
0.78125), an input that keeps its figures round. Weekly hours have at most two decimals, so
calendar working hours have at most three (37.33 h a week over 254 days is 1,896.364 hours), and
they are computed exactly, never as a float product. Net annual hours may not exceed them: an
availability above 1 is a validation error, never a cost.

Working days are the weekdays from the start date to the end date, both included, that are not
national holidays. The national holidays of Spain are the constant: 1 and 6 January, Good Friday,
1 May, 15 August, 12 October, 1 November, 6, 8 and 25 December, listed per year for 2026 to 2028. An
assignment date outside the listed years is a validation error on that field, never a calendar
without holidays.

Hours of an assignment:

```math
\text{nominalHours} = \text{workingDays}(\text{start}, \text{end}) \times \frac{\text{weeklyHours}}{5} \times \frac{\text{allocation}}{100}
```

```math
\text{effectiveHours} = \text{nominalHours} \times \text{availability}
```

Cost:

```math
\text{staffCost}_{\text{category}} = \sum_{\text{its assignments}} \text{effectiveHours} \times \text{costPerHour}_{\text{category}}
```

```math
\text{staffCost} = \sum_{\text{categories}} \text{staffCost}_{\text{category}}
```

```math
\text{directCost} = \text{staffCost} + \text{extraCosts}
```

```math
\text{overhead} = \text{overhead\%} \times \text{staffCost}
```

```math
\text{buffer} = \text{buffer\%} \times (\text{directCost} + \text{overhead})
```

```math
\text{totalCost} = \text{directCost} + \text{overhead} + \text{buffer}
```

Revenue and margin:

- **Revenue:** fixed price = the price. T&M = Σ effective hours × the category's sell rate.
- **Direct margin** = revenue − direct cost. **Net margin** = revenue − total cost.
- **Margin %** = margin / revenue, always over revenue.
- **Effective rate** = revenue / Σ effective hours.

Allocation is an integer from 0 to 100, and percentages that touch money are basis points (rule g),
so the formulas divide by 100 and 10,000 where they apply them.

Rounding (rule g):

- Every intermediate value is exact: hours, cost per hour and the products are fractions, never
  floats rounded on the way.
- The result lines are the staff cost of each category, staff cost, each extra cost, direct cost,
  overhead, buffer, total cost, revenue, direct margin and net margin. Each is rounded once to the
  cent, half away from zero.
- Each line is computed from the already rounded lines it depends on (staff cost is the sum of the
  rounded staff cost of each category; direct cost is the rounded staff cost plus the rounded extra
  costs; overhead is the overhead % of the rounded staff cost), so the lines always add up as shown.
- Margin % is rounded to basis points and the effective rate to cents per hour, half away from
  zero. Without revenue there is no margin %, and without effective hours no effective rate.
- A result line beyond what `numeric(12,2)` holds (±9,999,999,999.99 €), or a margin % or effective
  rate too large to hold exactly, is an error, never a silently wrong amount.

A recurring extra cost is an amount per month, prorated by day per calendar month: each month it
covers adds the amount × the days covered / the days in that month, so a whole month costs exactly
the amount. Without dates it spans the project's planned period, or else the project span (rule d);
when the scenario has no assignments and the project has no planned period there is no span, and
the cost is undetermined until the project gets a planned period or the scenario a team
([Partial results](#partial-results)).

Margin status compares the net margin %, as rounded to basis points, with the target margin:
**green** at or above the target, **amber** below the target with a net margin of zero or more,
**red** with a negative net margin, whatever the target. Without revenue there is no margin %, so there is no status
either, unless the net margin is negative, which is **red**. With an undetermined net margin there is
no status at all.

Validation: every input is checked with Zod before any calculation, and an invalid one fails with
the path of the field, never a silent result. Missing (`null` or `undefined` where a value is
required), `NaN`, infinite and empty values are all invalid, as are money that is not integer
cents and percentages that are not integer basis points. A sell rate of 0 € is valid (internal or
unbilled work); a fixed price and a T&M budget cap, when set, are at least 1 cent, so a fixed price
always has revenue, and without one revenue is undetermined (rule l). Weekly hours are above 0 and at most 168, in hundredths. Assignment, extra cost and category rate ids do
not repeat, an assignment reports to another assignment of the same scenario, and a recurring cost
has both dates or neither (the issue points at the missing one). An extra cost's label, when set,
is 1 to 100 characters and not blank.

The UI shows both nominal hours (to plan) and effective hours (for cost and billing).

### Staff cost by category

Costs are shown per category, never per person ([ADR 0003](adr/0003-structure-not-people.md)), so
every result, complete or partial, breaks staff cost down into one line per category of the
scenario:

- **Which categories:** every category with at least one assignment in the scenario, even when its
  effective hours are 0 (allocation 0%), in the order each first appears in the assignments. A
  category with a rate but no assignment has no line.
- **Effective hours:** the sum of its assignments' effective hours, exact.
- **Cost:** its staff cost, a result line rounded once to the cent from the exact product of its
  hours and its exact cost per hour. Staff cost is the sum of these rounded lines, so they always
  add up to it. Rounding per category instead of over the exact total moves staff cost by at most
  half a cent per category; in the guide case it moves nothing.
- **Cost per hour:** the category's exact cost per hour rounded to cents, half away from zero, for
  display only, like the effective rate. The cost never comes from it, so the shown cost per hour
  times the hours may differ from the cost by a few cents.

A category without a rate (rule k) has its line, with its effective hours and an undetermined cost
and cost per hour; the categories with a rate keep theirs. The lines are money, so they are
restricted like every other result line (ADR 0005).

The small-category warning of rule j is not part of the calculation: it depends on how many active
people the organization has in each category, which is not an input of the engine (see
[Small categories](#small-categories)). The caller adds it to the line with the same category.

Showing whole euros is formatting, not a second rounding: rounded to the euro one by one, the lines
can differ from the staff cost line by up to half a euro per category (in the guide case they add
up to 105,319 € against 105,318 €). Where the lines are shown in whole euros, they keep their exact
cents in the data.

### Partial results

A result is made of lines, and each line is in one of four states:

| State          | Meaning                                                                              | Shown as                                                    |
| -------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Determined     | Computed from inputs that are all known, exactly as for a complete result            | The amount                                                  |
| Undetermined   | An input it needs is missing: a category's rate (k), a fixed price (l) or a span (d) | No amount, never 0, and what is missing                     |
| Not applicable | The line has no meaning for these inputs, whatever is filled in                      | No amount, and why (no revenue for a margin %, for example) |
| Invalid        | An input breaks a validation rule                                                    | The whole result fails with the field's path                |

Invalid input never gives a partial result: validation runs first and fails as before. Only missing
data is undetermined.

The summary adds no figure of its own to a result, only ways to show it: it counts the lines with an
amount ("Complete · N of N lines"), splits revenue into a cost share (100 % − net margin %, from its
basis points) and the net margin, and holds the net margin back while the team is empty, although
the engine determines it from the price and the extra costs, unless an undated recurring cost lacks
its span.

Which line depends on which:

- **Staff cost of a category:** undetermined without its rate. **Staff cost:** undetermined if any
  category's line is.
- **A fixed or dated recurring extra cost:** always determined. **An undated recurring extra cost:**
  undetermined without a span, that is in a scenario without assignments of a project without a
  planned period (rule d). **A percentage extra cost:** undetermined if its base (staff cost or
  revenue) is.
- **Revenue:** with a fixed price, the price, or undetermined without one. In T&M, undetermined if
  any category of the team has no rate, since its sell rate lives in the rate.
- **Direct cost** (staff cost and each extra cost), **overhead** (staff cost), **buffer** (direct
  cost and overhead) and **total cost** (direct cost, overhead and buffer): each is undetermined if
  any line it is computed from is. With only a price missing and a percentage cost over revenue,
  overhead stays determined while direct cost, buffer and total cost do not.
- **Direct and net margin:** undetermined if revenue or the cost they subtract is.
- **Margin %:** undetermined with an undetermined margin; not applicable with a revenue of 0.
- **Effective rate:** not applicable without effective hours, whatever revenue is; otherwise
  undetermined with undetermined revenue.
- **Budget cap warning (rule e):** judged only with determined revenue. With undetermined revenue it
  is not judged, and the UI never says the cap holds.
- **Hours** (nominal and effective) never depend on money: they are always determined.
- **Margin status:** none unless the net margin is determined (see [Formulas](#formulas)).

A determined line is computed and rounded exactly as in a complete result, only from determined,
rounded lines, so filling in the missing data never changes the lines that were already shown (an
invariant below). The overflow check of [Formulas](#formulas) applies to determined lines; filling
in the data can still make the whole result fail with it. A subtotal of the determined lines is
never shown as a total: where the total is undetermined, the UI says what is missing (each category
without a rate, the missing price) instead. A category's rate holds its cost and its sell rate, and
the UI names the one each line needs: the cost for cost lines, the sell rate for T&M revenue and the
effective rate, and both for a T&M margin («Falta el coste de …», «Falta la tarifa de venta de …»). The complete result, with every line determined, keeps
the guide case and the invariants as its tests.

Choosing is unchanged: a missing rate still blocks it and a missing price does not
([Choosing a scenario](#choosing-a-scenario)).

### Why effective hours

Cost per hour is loaded: it divides a year's cost by net hours, which already exclude holidays,
leave and training. Multiplying it by calendar hours would count that time twice and overstate the
cost of long assignments by up to about 28 to 31%, depending on the year. Applying the availability
factor to the hours makes a full year at 100% of the reference year, at the default weekly hours,
cost exactly the fully loaded annual cost (see the first invariant below).

## Rules

| #   | Topic                 | Rule                                                                                                                                                                                                                                                                                                                                                                          |
| --- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a   | Weekly hours          | Stored on the assignment: copied from the person when one is placed (add or edit), or from Config for a new open role; an edit may change them                                                                                                                                                                                                                                |
| b   | Choosing freezes      | Choosing a scenario points at a revision, which keeps its rates, overhead %, buffer %, availability factor, price, planned period, extra costs, hours and result ([Choosing a revision](#choosing-a-revision)). Target margin is not in it. Other scenarios always use current values. See [What choosing freezes](#what-choosing-freezes)                                    |
| c   | Over-allocation       | Per person and week: chosen scenarios of other projects plus the scenario being edited. Never two scenarios of the same project. See [Weekly load](#weekly-load)                                                                                                                                                                                                              |
| d   | Recurring extra costs | Prorated by day. Without dates they span the project's planned period, or, without one, the project span: from the first assignment start to the last end. Without either, such a cost is undetermined, never 0. See [Partial results](#partial-results)                                                                                                                      |
| e   | Price in T&M          | An optional budget cap with a warning. Percentages "over price" use the calculated revenue                                                                                                                                                                                                                                                                                    |
| f   | Margin %              | Over revenue                                                                                                                                                                                                                                                                                                                                                                  |
| g   | Money                 | Euros in `numeric(12,2)` in Postgres, integer cents in TypeScript; money-bearing percentages in `numeric(5,2)`, basis points in TypeScript; allocation an integer from 0 to 100 ([ADR 0010](adr/0010-money-in-postgres.md)); a revision's restricted part holds them as integer cents and basis points in JSON (ADR 0010, 2026-11-23). Rounded once per result line, EUR only |
| h   | Holidays              | One national calendar in v1, kept as a constant in code, not in the database; a known limitation. A chosen scenario's hours come from its chosen revision (v0.5's slice 6), so changing the constant no longer moves them                                                                                                                                                     |
| i   | Chosen scenario       | At most one per project, enforced by a partial unique index                                                                                                                                                                                                                                                                                                                   |
| j   | Salary leaks          | Without rate access, no costs or margins: restricted entities return no rows (ADR 0005). A warning when a category has 1 or 2 active people, since its cost reveals a salary. See [Small categories](#small-categories)                                                                                                                                                       |
| k   | Missing rate          | A category without a rate leaves its staff cost line undetermined, and every line that depends on it, never a cost of 0. The other lines are still shown. See [Partial results](#partial-results)                                                                                                                                                                             |
| l   | Missing price         | A fixed-price project without a price leaves revenue undetermined, and every line that depends on it, never a revenue of 0. Costs that do not depend on revenue are still shown. See [Partial results](#partial-results)                                                                                                                                                      |

### Small categories

Costs are per category, never per person, but a category's rate is only an average when enough
people share it. With 1 or 2 people, anyone who reads the rate can work out a salary. Rule j turns
that into a warning:

- **Who counts:** the organization's active people in the category, wherever they are assigned.
  Inactive people and open roles do not count: they draw no salary. A scenario's team is not the
  count either, since the rate belongs to the organization, not to the scenario.
- **When it warns:** with 1 or 2 active people. With none the rate describes no one yet; with 3 or
  more it is an average.
- **Where it shows:** wherever the rate is read or edited, and next to the category's cost on the
  canvas. Only users with rate access see costs, so only they see the warning.
- **What it changes:** nothing in the calculation. It is a warning, not a block: the cost is still
  shown, and the organization decides whether to merge the category or accept it.

It is one pure function in `src/lib/rates`, apart from `calculateScenario`: the engine gets a
scenario and its rates, not the organization's headcount.

### What choosing freezes

_Retired in slice 6c: this section is how choosing worked before slice 6, kept as history. A chosen scenario keeps all of this in its revision, and the frozen tables are gone._

A chosen scenario is a commitment: its cost must not move because someone edits the organization's
settings later. Its revision keeps, among the rest, everything its cost depends on that lives
outside the scenario, which choosing copied into frozen rows before v0.5's slice 6:

- **Category rates:** the fully loaded annual cost (or manual cost per hour) and the sell rate of
  each category it uses. Its cost per hour is derived from them, never stored rounded.
- **Overhead % and buffer %:** the values in effect when it is chosen, the project's overrides or
  else the organization's CostConfig.
- **The availability factor.** It comes from Config (net annual hours and default weekly hours) and
  the holiday calendar, and multiplies every assignment's hours, so without keeping it, changing net
  annual hours would change the cost of every chosen scenario. It is kept as its two terms, net
  annual hours and calendar working hours, so the factor is exactly the one the scenario was costed
  with, with no rounding.

**Until v0.5's slice 6 a chosen scenario was not a record of its result.** It kept the list above
and nothing more: its result could still move with what was not frozen, and unchoosing deleted the
frozen rows. The UI calls it chosen, never frozen or approved as a whole.

**From slice 6** ([ADR 0013](adr/0013-scenario-revisions.md)) choosing points at a revision, which
holds all of the above and also the price, the planned period, the extra costs, the hours and the
result, so nothing but the margin status moves a chosen scenario. Unchoosing removes the pointer and
keeps the revision. Nothing writes or reads FrozenRate and FrozenCostConfig any more: a backfill
made a revision for every chosen scenario from its existing frozen rows, never from current rates,
and from the values it was costed with that day for the rest, so no chosen result moved; a later
migration (0017, slice 6c) dropped both tables. See [Choosing a revision](#choosing-a-revision).

**Target margin is not in it.** It is a goal, not a cost: changing it never changes a chosen
scenario's cost or margin, only its green, amber or red status, which is always judged against the
organization's current target.

**Without rate access** a chosen scenario shows its revision's open part: its team and effective
hours as stored, so everyone reads the same hours, whatever Config says today.

## Loading a scenario

The loader, `loadScenario` in `src/db`, reads a scenario inside `withOrganization`, builds the
inputs of `calculateScenario` with the pure functions of `src/lib/scenarios`, as
[The calculation](#the-calculation) lists them, and runs it from the current values. A chosen
scenario is not costed: the loader reads its chosen revision, its team and stored result, with its
restricted part only with rate access (see [Choosing a revision](#choosing-a-revision)). The demo
seed chooses its two ongoing scenarios the way choosing does.
Every organization has its Config and CostConfig from the moment it exists (the starting template
creates them), so a missing one is an error, never a partial result.

Everyone gets the open part, read only from open tables:

- the project's name, client, pricing model, planned period and description, the scenario's name and
  whether it is chosen, and
  the name of the project's other chosen scenario, if any, which choosing this one replaces (rule i);
- the team: each assignment's project role, category (id and name), person (id and name, or none
  for an open role), reports to, weekly hours, allocation and dates, in the order of their start
  date;
- the project span, from the first assignment start to the last assignment end (rule d), with its
  working days; a scenario without assignments has none.

The organization's name is not part of it: the organization page reads it from `auth.organization`.

- **With rate access** it adds the engine's result, the small-category warning of rule j for
  each category of the scenario that has 1 or 2 active people, and what the summary shows next to
  the result lines: the overhead % and buffer % the engine applied (the project's overrides or
  else the CostConfig), the target margin, and each extra cost's label and kind.
- **Without rate access** the restricted tables return no rows, so it adds only the hours: the
  scenario's nominal and effective hours and those of each assignment. Never a result line, a rate
  or a warning about money.

An assignment date outside the calendar's years stays a validation error on that field (see
[Formulas](#formulas)): neither the reference year nor the project span turns it into another kind
of error.

To edit the scenario, the loader also returns its **basis**: everything the page needs besides the
team to show it and recalculate it on every change, with the same pure function the loader runs
(`scenarioView` in `src/lib/scenarios`). It holds the open part's project and scenario, every
category and person of the organization (name, category, weekly hours and whether active, which
the change model checks against), Config's default weekly hours, the project's planned period (new
assignments start from it, the engine's inputs carry it for undated recurring costs, and it holds
no money) and the engine's inputs without assignments. With rate access these are the engine's inputs, never the stored salaries, plus every
small category of the organization, and for a chosen scenario its chosen revision; without it, only the hours inputs, which hold no money
([ADR 0005](adr/0005-rate-access-in-the-database.md)). The team, as the change model's
assignments, and the scenario's version, the base of the next save, come with it.

## Editing a scenario

v0.2 lets people build a scenario's team. Every edit is a change, made the same way by dragging,
by the keyboard menus or by undo and redo ([ADR 0008](adr/0008-simulator-interaction-stack.md)).
The change model is pure and lives in `src/lib/scenarios`; saving is in
[ADR 0011](adr/0011-saving-edits-and-the-visitor-copy.md).

Editing a team needs no rate access: assignments hold hours and structure, never money
([ADR 0005](adr/0005-rate-access-in-the-database.md)). Without rate access the summary keeps showing
hours only.

A signed-in member creates a project's scenarios from its page, one at a time: an empty team, not
chosen, named after how many the project has («Escenario 2»), which opens in the editor. It needs no
rate access, and the server refuses it until the organization has a category, since a team is
built from them. A
visitor's copy and the demo never create an empty one; anyone with rate access may duplicate one
instead ([Duplicating a scenario](#duplicating-a-scenario)).

### Changes

| Change  | What it does                                                                                                                                                                                        |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add     | Adds an assignment: a person (taking their category and weekly hours, rule a) or an open role (a category and Config's default weekly hours), with a project role, allocation, dates and reports to |
| Move    | Changes who an assignment reports to: another assignment of the scenario, or none (a root)                                                                                                          |
| Remove  | Deletes an assignment. Its direct reports move up to the assignment it reported to, or become roots, so removing someone never removes their team                                                   |
| Edit    | Changes an assignment's project role, allocation, weekly hours or dates, fills an open role with a person, changes who fills it, or turns a person's assignment back into an open role              |
| Restore | Puts a removed assignment back exactly as it was, with the reports it had. Only undo makes it: it is the inverse of a remove                                                                        |

A new assignment starts at 100% allocation and spans the project's planned period, or else the
project span (rule d), or, in a scenario without assignments of a project without a planned period,
the next full month. Its project role starts as its category's name, and can be
changed. Ids of new assignments are made by the client
(`crypto.randomUUID()`), so a change means the same thing before and after it is saved. For the
same reason, an edit that fills an open role is recorded with the weekly hours it copied from the
person, not left to copy them again when it is saved. Turning a person's assignment back into an
open role keeps its weekly hours: they describe the seat, and the edit can change them.

Dragging takes the same steps as the menus, and drops only where they would act
(`dropAction` in `src/lib/scenarios`). A person dragged from the bench onto an assignment is added
as its report, and onto the canvas at the top of the team, with the defaults above: the drop opens
no dialog, and "Edit…" or undo change it after. A person already on the team cannot be dropped. An
open role dragged from the bench is added the same way, with Config's weekly hours, as often as it
is dropped. An assignment dragged onto another one moves under it, and onto the canvas to the top,
only where "Move to…" offers it; anywhere else the drop does nothing.

A change is checked against the team it applies to, and a rejected change never reaches the history
(ADR 0008, point 5). It is rejected, with a reason the UI can show, when:

- **it changes nothing:** a move to where the assignment already reports, or an edit to the values
  it already has. It would only take an undo slot;
- **it makes a cycle:** an assignment would report to itself or to one of its own reports;
- **the same person appears twice** in the scenario. A person who works on two parts of a project
  is one assignment with the sum of both allocations;
- **a person fills an assignment of another category.** The cost is per category (ADR 0003), so
  someone else's category would cost them at another rate. Add them as themselves instead;
- **the person is inactive;**

The person's checks (inactive, category, and whether the organization knows them) apply when a
person is placed: an add with a person, or an edit that changes who fills an assignment. A loaded
team may already hold a person who was deactivated or moved to another category after being
assigned; editing that assignment's other fields, removing it and undoing the removal still work.
A restore only checks that the team can take it back: its id is free, its parent and reports exist,
it makes no cycle, the organization still knows its category and person, and the person is not on the
scenario again. Undo can still fail when the team
cannot take an inverse (for example, undoing an edit that replaced a person who is now inactive):
the UI says so and the history stays where it was.

- **the dates are impossible:** the end before the start, or a date outside the calendar's years
  (rule h);
- **a value is out of range:** allocation outside 0 to 100, weekly hours not above 0, above 168 or not in
  hundredths, an empty or blank project role, or one longer than 100 characters;
- **it points at nothing:** an assignment, person, category or parent that is not in the scenario or
  the organization, or an add whose id is already taken.

### History, undo and redo

The history is the list of changes made in the page, with a cursor. Undo moves the cursor back one
entry and redo forward one; a new entry drops everything after the cursor. Each entry keeps its
changes and the inverse that undoes them, computed against the team they applied to (undoing a
remove restores the assignment and puts its reports back under it). An entry holds one change,
except an [example team](#starting-from-an-example-team), whose adds are one entry: applied whole or
not at all, and undone in one step.

What is left to save is kept next to the history: every change, undo and redo adds the changes it
applied (a change, or an entry's inverse), and a successful save drops those it sent. Undoing a saved
change therefore saves its inverse, and the history survives saving. The history lives in memory
only: reloading the page starts from what was last saved.

### How busy a person is

The bench shows how busy each active person is **today**: the sum of their allocation over every
chosen scenario with one of their assignments covering today (start and end included), in the
`Europe/Madrid` time zone. It is an integer percentage and may exceed 100%, which is
over-allocation (rule c). Open roles and scenarios that are not chosen do not count. It holds no
money, so everyone sees it. Week by week over-allocation, with the scenario being edited, is v0.4's
health check ([Weekly load](#weekly-load)). The bench also marks who is already on the team being edited, since a person can be
on a scenario only once.

### The demo's dates

The demo seed keeps the guide case's fixed 2027 dates, so its figures here, in the README, in the
tests and on the landing, which costs Plan A from the same data (`src/lib/demo/guide-case.ts`), never
change. The landing's scenes cost changes to Plan A the same way (`costGuideVariant`): one more week
at the same price, a junior added under the tech lead, and Plan B, a junior instead of the frontend
developer. Its two ongoing projects, whose chosen scenarios give the bench its occupancy,
are anchored instead to the day the seed runs, in `Europe/Madrid`:

- **Delivery plan:** from the first working day of the month 8 months back to the last working day
  of the month 5 months ahead.
- **Run plan:** from the first working day of the month 4 months back to the last working day of the
  month 7 months ahead.

Internal tooling's planned period, 1 April to 31 December 2027, is fixed too, not anchored to the
seed's day: its scenario has no extra costs, so it moves no figure.

Both are clamped to the years the national calendar lists (rule h), and never start after or end
before the seed's day, so they always cover it: on the calendar's first or last day off, covering it
wins and a span starts or ends on that day. A seed run on a day outside those years fails: the
calendar needs a new year. Each is chosen as choosing does, its revision costed with the calendar
of its reference year. Production reseeds on every deploy and daily (ADR 0006), so its spans follow today.

### Choosing a scenario

Choosing a scenario needs rate access and does what rule b says, in one transaction: it unmarks
the project's previously chosen scenario (rule i), makes a revision of the scenario as saved with
the current values, or uses its latest again when nothing differs ([When one is made](#when-one-is-made)),
and marks it chosen, pointing at that revision. Unchoosing, also with rate access only, removes the
pointer; the revision stays. Both move the scenario's version on, like a save, so a page holding an older version
gets a conflict instead of overwriting the choice. A scenario with a category without a rate cannot
be chosen: its staff cost is undetermined (rule k). An empty team commits to nothing: the page does not
offer choosing it, and the server refuses it from v0.3. Nor can one whose dates fall outside the
calendar's years be chosen: the engine cannot cost it (rule h), so there is no revision to point at,
and the server refuses it. Those are the only rules that block choosing: a scenario with
undetermined revenue (a missing price) can be chosen.
Choosing what is chosen, or unchoosing what is not, is refused as changing nothing, and the demo
template is never chosen or unchosen: only its visitors' copies are
([ADR 0011](adr/0011-saving-edits-and-the-visitor-copy.md)).

**A chosen scenario's team cannot be edited.** It is a commitment: the page shows its chosen
revision's team, locked. To change it, unchoose it, edit it and choose it again, which makes a
revision with the current values. Choosing an older revision, which lists what changed since first,
is [Choosing a revision](#choosing-a-revision).

**What the confirmations say.** Confirming a choice shows first the revision that leaves and the
result that enters, face to face ([The two face to face](#choosing-a-revision)), then what choosing
does. Confirming an unchoice is not a danger, so it says in rows what stays and what changes: the
revision stays, with its team and its result; the team can be edited again, costed with today's
values; and its people stop counting as busy on this project, so the weekly load of other projects
no longer counts them here (rule c). A team of open roles only frees no one, and says so.

### Duplicating a scenario

From v0.4 a scenario can be duplicated, to make a variant of a team without rebuilding it. The copy
is a new scenario of the same project, in one transaction:

- **What it copies:** every assignment, with new ids and its `reports to` pointing at the copy's
  assignment that matches the one it pointed at, so the team tree is the same; and every extra
  cost, with a new id. A scenario has no settings of its own besides its name: overrides live on
  the project (ProjectPricing), which both scenarios share. Nothing is shared with the original, so
  editing one never touches the other.
- **What it does not copy:** whether it is chosen and its revisions. The copy is always a draft
  with version 1, costed with the current values (rule b). A chosen scenario may be duplicated:
  its copy takes the team and extra costs its page shows, its chosen revision's, but not the
  revision's rates or settings, so its cost differs when they changed after choosing. A non-chosen
  scenario and its copy give the same cost and margin.
- **People are copied as they are:** a person who was deactivated or moved to another category
  after being assigned stays on the copy, as a loaded team keeps them ([Changes](#changes)).
- **Its name** is the original's followed by a suffix in the language of whoever duplicates, like a
  new scenario's: in Spanish « (copia)», or « (copia 2)», « (copia 3)» and so on, the first one no
  scenario of the project has (« (copy)» in English). The original's name is cut at the end, never
  the suffix, so the whole stays within 100 characters, and spaces the cut leaves at its end are
  dropped. A copy of a copy is numbered with the original, not given a second suffix: duplicating
  «Plan A (copia)» gives «Plan A (copia 2)», or the next number the project does not have. A name
  counts as a copy when it ends in the suffix of the language of whoever duplicates.
- **It needs rate access,** like choosing: extra costs are restricted money
  ([ADR 0005](adr/0005-rate-access-in-the-database.md)), and a copy without them would cost
  differently without its author seeing it. A page without rate access, `?access=none` included,
  does not offer it, and the server refuses whoever lacks it. A member also needs to edit teams,
  since the copy is a team to edit.
- **At most 20 scenarios per project:** duplicating into a project that has 20 is refused, for
  members and visitors alike. The limit is on duplicating only: creating an empty scenario is
  not limited in v0.4.
- **It waits for the original:** a save or a choice of the original waits for the copy, or the copy
  for them, so the copy never holds half a save. Choosing and duplicating lock the project before
  its scenarios, so neither waits on the other forever.
- **Visitors duplicate in their copy:** the demo template is never written, so a visitor without a
  copy gets one in the same transaction, as on a first save
  ([ADR 0011](adr/0011-saving-edits-and-the-visitor-copy.md)).

The copy opens in the editor. Comparing it with its original matches people by person, since its
assignments have new ids ([Comparing scenarios](#comparing-scenarios)).

### Starting from an example team

From v0.6 an empty team can start from an example team instead of one assignment at a time. An
example team is the shape of a team: open roles with a project role, an allocation and who they
report to. It holds no people and no money, so it needs no rate access, only the right to edit
teams, like any other change ([ADR 0003](adr/0003-structure-not-people.md),
[ADR 0005](adr/0005-rate-access-in-the-database.md)). The examples are code constants, the same for
every organization; an organization cannot save its own yet.

| Example                 | Open roles, as project role (allocation) → who they report to                                                                                                               | Full-time equivalents |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------: |
| Proof of concept        | Project Manager (20%); Senior Developer (100%) → PM; Frontend Developer (50%) → PM                                                                                          |                   1.7 |
| Web application         | Project Manager (50%); Senior Developer (100%) → PM; Frontend Developer (100%) → PM; DevOps Engineer (50%) → PM; Junior Developer (100%) → Senior Developer                 |                   4.0 |
| Product with a platform | Project Manager (50%); two Senior Developers (100%) → PM; Frontend Developer (100%) → PM; DevOps Engineer (100%) → PM; Junior Developer (100%) → the first Senior Developer |                   5.5 |
| Maintenance             | Project Manager (20%); Senior Developer (50%) → PM; Junior Developer (100%) → Senior Developer                                                                              |                   1.7 |

The project roles are the Consultancy template's category names. Applying an example:

- **Only on an empty team,** never merged into one that has assignments (the adds are refused there), and never on a chosen
  scenario or a viewer's page, which cannot be edited.
- **Each role takes one of the organization's categories.** The category whose name is the role's,
  ignoring case and the spaces around it, is chosen first (the first listed, if several); the person can choose another one, or
  leave the role out. A role without a category of that name has none chosen, and the example is
  not applied until each role has a category or is left out. No category is created: a team is
  built from the organization's categories ([Editing a scenario](#editing-a-scenario)). At least
  one role must stay.
- **A role left out passes its reports to the role it reported to,** or makes them roots, as
  removing it would ([Changes](#changes)).
- **Each role is an add,** an open role with the example's project role and allocation, Config's
  default weekly hours and the dates of a new assignment in an empty team: the planned period, or
  the next full month. Managers come before their reports, so each add finds its parent.
- **The adds are one history entry:** applied whole or not at all, undone and redone in one step.
  Saving sends them as the adds they are, so the server checks each one as usual.

The cost is the chosen categories' (ADR 0003): a Frontend Developer role given the Senior Developer
category costs as a Senior Developer, under the project role «Frontend Developer».

## The organization at a glance

Inicio and the projects list show every project of the organization at once, costed exactly as
the scenario page costs each scenario: the same engine over the same basis, a chosen scenario as
its revision stored it (rule b). Nothing here is stored; it is read again on every request. In code this
is the organization's portfolio: `loadPortfolio` reads it, and `src/lib/portfolio` works out what
follows.

With rate access each scenario's money also lists its undated recurring costs, by id and label,
never their amounts: the project form names the ones a new planned period moves
([Planned period](#planned-period)). Without rate access a scenario has no money, so no list.

### A project's margin

A project's margin is the net margin and status of one of its scenarios, never a sum or an average
of several:

- **The chosen scenario's**, when it has one.
- **Its only scenario's**, when none is chosen and it has exactly one, marked as not chosen.
- **The range of its scenarios' net margins** when none is chosen and it has two or more: from
  the lowest amount to the highest, with the status of the worst of them (a loss, then under
  target, then on target, then one without status). Picking one of them would be a choice nobody
  made, so the range shows what is at stake without choosing; it has no margin %, since each
  percent is over its own revenue. While any of them is pending, the range is pending too and says
  what the first of them, in name order, misses. Ends that are the same show one amount. The
  project's row says how many scenarios it has, marked «Sin elegir».
- **None** for a project without scenarios.

Margins of different projects are never added: each margin % is over its own revenue (rule f). A
margin that is pending says what it misses, as on the scenario page. Margins, ranges and status are
restricted (rule j): without rate access the project shows its scenario only.

### Pending corrections

What Inicio asks the organization to fix: the warnings the engine reports on every scenario of the
organization, chosen or not, gathered **once per missing input, not once per scenario**:

- **A category's missing cost:** a category without a rate that some scenario uses (rule k).
- **A category's missing sell rate:** the same category, only when a scenario of a time-and-
  materials project uses it, since a fixed price does not need it. A category's cost and sell rate
  live in one rate today, so both corrections appear together.
- **A project's missing price:** a fixed-price project without a price that has a scenario (rule l).
- **A project's missing planned period:** a project without a planned period with a scenario whose
  undated recurring cost has no span: it has no assignments (rule d).
- **A project's exceeded budget cap:** a warning, once per time-and-materials project, for the
  scenarios whose revenue is over its cap (rule e).

A chosen scenario's corrections are the warnings its chosen revision stored, since that is what its
page shows; fixing them moves it only once it is chosen again.

Each correction names the first scenario it affects (chosen scenarios first, then by project and
scenario name) and how many more it affects, and leads to that scenario; a missing price or planned
period leads to the project. They are listed in the order above, then by name. All of them are
restricted: which categories lack a rate is itself restricted, so without rate access there are
none, nor a count.

### Inicio at a glance

Inicio opens with a few figures, each a way to the section that explains it. They count things or
repeat one figure; none adds money or averages occupancy across projects or categories.

- **To decide:** how many items the group of that name holds, below. Open.
- **To fix, and warnings:** the pending corrections above, exceeded budget caps included.
  Restricted.
- **Projects under target:** those whose margin, as above, has the status under target or loss. A
  range counts by its worst status; a pending margin and one without status do not count.
  Restricted.
- **Highest occupancy today:** the busiest category's, with its name; the first by name when
  several share it. None while nobody is active. Open.

Without rate access the two restricted figures do not exist, and two open ones take their place:
the projects with a chosen scenario, out of all of them, and the active people.

### What needs the reader

Inicio gathers what waits for someone in three groups:

- **To decide:** each project without a chosen scenario, one without scenarios included; then each
  alternative waiting for review. An alternative waits while it is not chosen and was derived from
  the revision its project's chosen scenario points at today ([Derived alternative](#derived-alternative)).
  Choosing another revision or unchoosing ends the wait, since the project's choice is then the
  question; nothing stores that someone reviewed or dismissed it. Open data: everyone reads this group.
- **To fix:** the pending corrections above, except exceeded budget caps. Restricted.
- **Warnings:** the exceeded budget caps. Restricted.

With rate access, each item to decide also says what is at stake: a project its margin as above
(one scenario's, the range of several, or none without scenarios), and an alternative its net
margin and how much more or less it is than its chosen scenario's, while both are known. Both are
margins of one project, so the difference adds nothing across projects (rule f). Restricted.

The page says they need the reader only to someone who may choose: with rate access and not read
only, visitors included. Someone without rate access reads the first group as what is left to
decide, and a viewer with rate access reads all three as what waits on the organization.

### First steps

While any of these is open, someone who may create projects sees them on Inicio, read again on
every request and never stored, so a step undone is open again:

1. **Categories and costs:** some category has a rate. One without a rate cannot be in a chosen
   scenario (rule k), so it is not enough. Restricted: the page learns only yes or no.
2. **People:** someone is active, since only active people can join a team.
3. **First project:** there is a project.
4. **Choose a scenario:** some project has a chosen one. The step leads to the only project, or to
   the projects left to decide when there are several.

### The project page

A project's page lists its scenarios, one row each with its one state. The chosen one goes first,
with the number of the revision it points at. Each alternative hangs under the scenario whose
revision it was derived from, however deep it was derived, and says that revision's number; one
whose revision was deleted stands on its own and says so, and a chosen alternative goes first like
any chosen scenario. The rest keep their order, each followed by what hangs from it. With none
chosen and two or more, it says how many wait to be compared. A scenario is an alternative when it
records when it was derived, so it stays one after its revision is deleted
([Derived alternative](#derived-alternative)).

Its **activity** is the eight newest of two things that are stored, newest first: each revision of
the project's scenarios (who made it, why and when) and each alternative (who proposed it and when).
At the same instant an alternative comes before a revision. It says when there are more, which each
scenario's own history lists in full. What is not stored is never said: who chose a revision that
already existed, who unchose one, or who created or duplicated a scenario. It is open data: everyone
reads the same activity, with or without rate access, and it never reads a revision's restricted part.

### Occupancy by category

Today's occupancy of a category is that of its active people (see
[How busy a person is](#how-busy-a-person-is)), weighted by their weekly hours: the share of the
category's working week that chosen scenarios book today, rounded to a whole percent, half up. A
part-time person weighs less than a full-time one. It may exceed 100%. Categories without active
people are left out; open roles and scenarios that are not chosen do not count. It holds no money,
so everyone sees it, and it is not availability during a project.

## Planned period

From v0.3 a project may have a planned period, a start and an end date, and a short description
for whoever reads its proposal. The period is a reference, not a limit:

- **New assignments start from it:** an add spans the planned period instead of the project span,
  as [Changes](#changes) says. An assignment's own dates stay editable.
- **It never refuses an assignment.** One that starts before it or ends after it is flagged on the
  team, with how far outside it falls in calendar days; so is a planned period the team as a whole
  does not cover, from its first start to its last end, with how many days it leaves at each side.
  A scenario without a team flags nothing. The flags hold no money: everyone sees them.
- **Undated recurring costs follow it** (rule d), in every scenario of the project but the chosen
  one, whose revision keeps the period it was made with, so all of them
  are costed over the same months. Without a planned period they follow each scenario's project span,
  as before, and in a scenario without assignments they are undetermined (rule d): removing the
  whole team or clearing the period never makes the scenario fail.
- **Changing it keeps every assignment as it was.** What moves is the undated recurring costs, so the
  form that changes it says which ones will follow, in the scenarios that are not chosen, and the
  summary recalculates. Shifting the
  assignments with it would be a separate, explicit action, not part of v0.3.
- **Its dates follow the calendar's rules** (rule h): inside the listed years, start not after end.

**Existing projects get none.** A migration cannot derive one: the project span belongs to each
scenario, and different scenarios of one project have different spans, so any value would change
the cost of some scenario without anyone asking. Their results stay exactly as they are until
someone sets a planned period.
The demo seed plans one on Internal tooling ([The demo's dates](#the-demos-dates)).

The description is 1 to 500 characters, not blank, and holds no money, so everyone who sees the
project sees it.

## Comparing scenarios

From v0.4 a project's scenarios can be compared side by side, to answer «which team suits this
project better?» before choosing one. A comparison is a view, not data: nothing is stored, and it is
read again on every request. A column can be chosen from it ([Choosing from the comparison](#choosing-from-the-comparison)). It is one pure function in `src/lib/comparison`, over the results the
scenario page already gets.

### What can be compared

- **Two or three scenarios of the same project**, each once. Scenarios of different projects are
  never compared: each margin % is over its own revenue (rule f), and their prices are unrelated.
- **The chosen scenario may sit next to drafts.** It shows its chosen revision, as its page does
  (rule b), and the drafts are costed with the current values; the comparison says which column
  shows a revision, and which one, since part of a difference may come from values changed since.
- **A scenario without assignments** may be compared: its lines are what the engine gives it.
- **Target margin** is the organization's current one for every column (rule b), so the margin
  statuses are judged against the same goal.

### The baseline

The first column is the **baseline**: the chosen scenario when it is among those compared, or else
the first one picked. The other columns show their figures and, for each line, the **difference**
from the baseline: that column's value minus the baseline's. The baseline only orders the columns
and signs the differences: it never changes a figure.

### What it shows

With rate access, for each scenario, the summary's result lines and the differences between them:

| Line                                                       | Difference                                                                             |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Staff cost of each category                                | In cents. A category absent from a team counts as 0 € and 0 hours there                |
| Staff cost                                                 | In cents                                                                               |
| Extra costs                                                | Their sum, in cents: the sum of each extra cost's rounded line, undetermined if any is |
| Direct cost, overhead, buffer, total                       | In cents                                                                               |
| Revenue                                                    | In cents. With a fixed price it is the same price in every column: a 0 € change        |
| Direct and net margin, with their %                        | Margins in cents; their % in percentage points, from their basis points                |
| Margin status                                              | None: each column shows its own status                                                 |
| Effective rate                                             | In cents per hour                                                                      |
| Nominal and effective hours, per scenario and per category | In hours, exact                                                                        |

- **Categories** are listed once, as the union of the teams: the baseline's in its order, then the
  others' new ones in the order they first appear. A category absent from a team shows «not on this
  team», never 0 €; for the difference it counts as 0, so the difference is the other column's whole
  amount.
- **Each extra cost** is listed in its column by label and kind, without a difference: extra costs
  belong to their scenario (another team may need other infrastructure), so two scenarios' extra
  costs are not the same cost even when their labels match. Their sum has a difference.
- **Small categories** keep their warning next to their staff cost in every column (rule j,
  [Small categories](#small-categories)): a difference between two columns can reveal a salary as
  well as the cost itself.
- **Differences are exact:** every result line is already rounded to the cent, so a difference of two
  of them is exact and never rounded again. A difference of 0 is shown as no change wherever the
  line shows; lines without a change fold away by default ([What it shows first](#what-it-shows-first)).
- **Effective rate** leads with a fixed price: revenue is the same in every column, so it is the
  figure that tells the teams apart (revenue ÷ effective hours). In T&M revenue moves with the team,
  and net margin, with its %, is the figure to read.

Everyone, with or without rate access, sees **the team differences**, which hold no money:

- **People:** a person in a column and not in the baseline **enters**; a person in the baseline and
  not in a column **leaves**; a person in both shows the changes to their category, project role,
  allocation, weekly hours and dates, if any. People are matched by person, never by assignment id,
  since a duplicated scenario gives its assignments new ids.
- **Open roles** cannot be matched one by one: they are compared per category, as how many open roles
  each column has and their nominal hours.
- **Hours** per scenario and per category, nominal and effective, with their differences.

Without rate access the comparison shows only that: teams and hours, never a result line, a margin
status, an effective rate or a difference in money (rule j,
[ADR 0005](adr/0005-rate-access-in-the-database.md)).

### What it shows first

From v0.7 the comparison answers its question at the top and keeps the rest below
([ADR 0017](adr/0017-visual-identity-v07.md), 2026-12-02).

- **The leading figure heads each column,** with rate access: the effective rate with a fixed price,
  net margin with its % in T&M (see above). Under it, in the other columns, its difference from the
  baseline. Without rate access a column's head has its name, and no figure. The heads stay in view
  while the lines scroll ([ADR 0020](adr/0020-comparison-structure.md)).
- **«De un vistazo» is the first row,** and never folds: whether a scenario is chosen and its
  revision, its team and, with rate access, the other of the two figures and the margin status.
- **More is better for the leading figure:** a higher effective rate earns more for each hour of the
  same price, and a higher net margin is more profit. A positive difference is better, a negative
  one worse, 0 is no change. A net margin whose amount does not move is read by its %; with that %
  missing, the amount decides, and 0 is no change. The sign and a word say so, never the colour alone.
- **A missing leading figure** (undetermined or not applicable, in the column or the baseline) has
  no difference: the head says the figure is pending or not applicable, and «De un vistazo» what is
  missing and in which column, as a difference cell does ([Partial results in a comparison](#partial-results-in-a-comparison)).
- **Below, only what changes.** A line changes when its difference, in at least one column, is not
  0 or is missing: a missing difference cannot say the line is the same. The margin status changes
  when two columns differ; a margin line changes when its amount or its % does; a category, an open
  role's category or a person changes when any of its lines does, and a person changes when they
  enter, leave or change in a column. The list of extra costs, which has no difference, follows
  their sum. The rest fold away under a filter, «Cambios», which is on by default and tells a
  screen reader how many lines are the same; turning it off shows every line. Folding hides no figure from someone who may see it: it is a view, and every
  line is one press away.
- **The count is of lines,** as their names say them: a category's nominal and effective hours are
  two lines, and the row with its name, like a group's title, is not one.
- **When no line changes,** the comparison says so, and the heads still show each column's figures.

### Partial results in a comparison

A figure keeps its state ([Partial results](#partial-results)): an undetermined line is shown as
undetermined in its column, with what is missing, and a line not applicable as not applicable.

- **A difference needs both figures.** When the line is undetermined or not applicable in the column
  or in the baseline, there is no difference, never one computed from 0 or from a subtotal. The
  difference cell says which column lacks the figure.
- **A category absent from a team is not undetermined:** it counts as 0 (see above). A category
  present without a rate is undetermined, and so is its difference.
- **Hours are always determined**, so their differences always exist.

### Choosing from the comparison

From v0.7 a column that is not chosen can be chosen from the comparison. It is the same choice as
from its page ([Choosing a scenario](#choosing-a-scenario)), with the same rules, rate access and
role, made on the version the comparison read: a scenario changed since is a conflict. Its
confirmation says the same: the project's chosen revision, which leaves, face to face with the
column's result, which enters, then what choosing does. A column with a category without a rate
says why it cannot be chosen; a team of no one is not offered. The comparison still stores
nothing itself: once chosen, it is read again, with the chosen column as the baseline.

### Comparison examples

These become the unit tests of `src/lib/comparison`. All three scenarios belong to the guide case's
project (fixed price of 200,000 €, 1 April to 29 September 2027, cloud at 1,000 € a month without
dates, 1,984 calendar working hours, target margin 25%), and every assignment is at 40 hours a week:

- **Plan A**, the guide case and the chosen scenario: Project Manager 50%, Senior Developer 100%,
  Frontend Developer 100%, DevOps Engineer 50%.
- **Plan B:** Plan A with a Junior Developer at 100% instead of the Frontend Developer.
- **Plan C:** Plan A without the DevOps Engineer.

Plan A is the baseline, since it is chosen. Differences are from it:

| Line                |               Plan A |               Plan B |              Plan B − A |                Plan C |               Plan C − A |
| ------------------- | -------------------: | -------------------: | ----------------------: | --------------------: | -----------------------: |
| Staff cost          |         105,318.35 € |          95,017.95 € |            −10,300.40 € |           87,364.72 € |             −17,953.63 € |
| Extra costs (cloud) |           5,966.67 € |           5,966.67 € |                     0 € |            5,966.67 € |                      0 € |
| Direct cost         |         111,285.02 € |         100,984.62 € |            −10,300.40 € |           93,331.39 € |             −17,953.63 € |
| Overhead            |          15,797.75 € |          14,252.69 € |             −1,545.06 € |           13,104.71 € |              −2,693.04 € |
| Buffer              |          12,708.28 € |          11,523.73 € |             −1,184.55 € |           10,643.61 € |              −2,064.67 € |
| Total cost          |         139,791.05 € |         126,761.04 € |            −13,030.01 € |          117,079.71 € |             −22,711.34 € |
| Revenue             |         200,000.00 € |         200,000.00 € |                     0 € |          200,000.00 € |                      0 € |
| Direct margin       | 88,714.98 € (44.36%) | 99,015.38 € (49.51%) | +10,300.40 € (+5.15 pp) | 106,668.61 € (53.33%) |  +17,953.63 € (+8.97 pp) |
| Net margin          | 60,208.95 € (30.10%) | 73,238.96 € (36.62%) | +13,030.01 € (+6.52 pp) |  82,920.29 € (41.46%) | +22,711.34 € (+11.36 pp) |
| Margin status       |                green |                green |                         |                 green |                          |
| Effective hours     |              2,437.5 |              2,437.5 |                       0 |              2,031.25 |                  −406.25 |
| Effective rate      |            82.05 €/h |            82.05 €/h |                   0 €/h |             98.46 €/h |               +16.41 €/h |

- **Categories:** Project Manager, Senior Developer, Frontend Developer and DevOps Engineer in
  Plan A's order, then Junior Developer, new in Plan B. In Plan B the Frontend Developer is «not on
  this team» and its difference is −30,413.71 €; the Junior Developer is not on Plan A's team and
  its difference is +20,113.31 €. In Plan C the DevOps Engineer's difference is −17,953.63 €.
- **Effective rate:** Plan B has the same hours as Plan A, so the same effective rate, although it
  costs 13,030.01 € less; Plan C has 406.25 fewer effective hours, so each hour of the same price is
  worth 16.41 € more.
- **Team:** in Plan B the Frontend Developer's person leaves and the Junior Developer's enters; in
  Plan C the DevOps Engineer's person leaves. Without rate access these team differences and the
  hours are all the comparison shows.
- **Partial result:** in an organization where the Junior Developer has no rate, Plan B's Junior
  Developer line, staff cost, direct cost, overhead, buffer, total cost and both margins are
  undetermined, with «Falta el coste de Junior Developer», and none of them has a difference.
  Revenue (the fixed price), the extra costs and the effective rate stay determined, with their
  differences of 0; so do the hours. Plan B's margin status is none. Plan C, which does not use
  the Junior Developer, is unchanged.

## Weekly load

From v0.4 the editor shows how busy each person is **week by week**, and flags over-allocation
(rule c), the first health check. It extends [How busy a person is](#how-busy-a-person-is), which
stays as today's figure, from a single day to the weeks of a scenario. It is one pure function in
`src/lib/load`, over assignments and dates: it holds no money, so everyone sees it.

**Load is what Squadio knows.** It comes only from the scenarios registered here: a week without
load means nothing is registered for that person, never that they are free. The UI says so wherever
it shows load.

### Which scenarios load a person

For the scenario on the page, being edited or only viewed:

- **That scenario**, whether chosen or not.
- **The chosen scenario of every other project** (rule i keeps it to one per project). From v0.5's
  slice 6 that is its chosen revision's team, not its saved one
  ([Choosing a revision](#choosing-a-revision)). A revision's page shows the load it stored, not
  today's.
- **Never two scenarios of the same project:** they are alternatives, not extra work. The project's
  own chosen scenario does not count when another of its scenarios is on the page; that one stands in
  for it. A chosen scenario on the page counts once.
- **Nothing else:** scenarios that are not chosen, other than the one on the page, commit no one.
  Open roles load no one, since they have no person. An assignment at 0% loads nothing.

### What a week is

A week is an ISO week, Monday to Sunday, in `Europe/Madrid`, like every date in Squadio. Its
**working days** are those of the national calendar (rule h): weekdays that are not national
holidays, so most weeks have 5 and a week with a holiday on a weekday has fewer. The days of the
week before 1 January 2026, the calendar's first listed day, are weekdays without a national holiday
(29 to 31 December 2025), so they count as working days of that week, although no assignment can
cover them.

### Load in a week

An assignment loads a week in proportion to the working days of that week it covers:

```math
\text{load}_{\text{assignment, week}} = \text{allocation} \times \frac{\text{workingDays}(\text{assignment} \cap \text{week})}{\text{workingDays}(\text{week})}
```

A person's load in a week is the sum over the assignments that load them (see above). It is a
percentage, kept exact as a fraction, and may exceed 100%.

- **Allocation, not hours:** load sums allocations, as today's occupancy does. An assignment's weekly
  hours, which may differ from the person's (rule a), do not change it.
- **A week without working days** carries no load, and nothing to judge.
- **Partial weeks** are what the proportion is for: an assignment at 100% that ends on a Wednesday
  and the next one at 100% that starts on the Thursday load that week 100%, not 200%.

**A week is over-allocated** when the person's exact load is above 100%. The display rounds the load
to a whole percent, half up; an over-allocated week whose load would round to 100% shows «>100 %»,
so an over-allocated week never reads 100%.

### Where it shows

- **On the bench**, each active person has a strip of weeks with their load, over the weeks of the
  scenario on the page: from the week of the earliest of its first assignment start and the project's
  planned start to the week of the latest of its last assignment end and the planned end. A scenario
  without assignments, of a project without a planned period, has no weeks, and the bench shows only
  today's occupancy, as before.
- **On the team** (canvas and table), an assignment with a person is flagged when that person is
  over-allocated in at least one week the assignment covers, a week with at least one of its working
  days. The flag lists those weeks, each with the load and the projects whose chosen scenarios add
  to it, by name: the first four, and how many more, so a long project stays readable (decided on
  2026-11-19). The table, which has no room for them, shows how many weeks and gives the sentence to
  screen readers; the tree's card shows it on hover and focus, and the bench lists every week. It
  is a warning, never a block: the change is still accepted and saved.
- **Inactive people** keep loading the weeks of their assignments, since a chosen scenario still
  commits them; they are not on the bench, but their assignments on the team are still flagged.

The flag names projects, never costs, and judges the team's structure, never the person
([ADR 0003](adr/0003-structure-not-people.md)).

### Load examples

These become the unit tests of `src/lib/load`. One person, all assignments at their 40 hours a week,
dates in 2027. «X» and «Y» are two projects; the scenario on the page belongs to Y.

| Case                  | Assignments                                                                                      | Week                         | Load                                                                 | Over-allocated |
| --------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------- | -------------------------------------------------------------------- | -------------- |
| Handover              | X chosen, 100% to Wed 9 June. Y on the page, 100% from Thu 10 June                               | 7–13 June (5 working days)   | 100% × 3/5 + 100% × 2/5 = **100%**                                   | No             |
| Overlap               | X chosen, 100% to Thu 10 June. Y on the page, 100% from Wed 9 June                               | 7–13 June (5)                | 100% × 4/5 + 100% × 3/5 = **140%**                                   | Yes            |
| Holiday               | X chosen, 80% all of October. Y on the page, 50% from Wed 13 October                             | 11–17 October (4: 12 is off) | 80% × 4/4 + 50% × 3/4 = **117.5%**, «118 %»                          | Yes            |
| Rounds to 100%        | X chosen, 99% all of December. Y on the page, 4% from Fri 10 December                            | 6–12 December (3: 6, 8 off)  | 99% + 4% × 1/3 = **100.33…%**, «>100 %»                              | Yes            |
| Same project (rule c) | Y chosen, 60%. Y's draft on the page, 60%. X chosen, 50%, all in the same weeks                  | any of them                  | 60% (draft) + 50% (X) = **110%**; Y's chosen scenario does not count | Yes            |
| Chosen on the page    | Y chosen and on the page, 60%. X chosen, 50%, in the same weeks                                  | any of them                  | 60% + 50% = **110%**, Y counted once                                 | Yes            |
| Drafts commit no one  | X's draft (not chosen), 100%. Y on the page, 60%, in the same weeks                              | any of them                  | **60%**                                                              | No             |
| Open role             | Y on the page: an open role at 100% of the person's category, and the person at 50% in X, chosen | any of them                  | **50%**: the open role loads no one                                  | No             |

## Revisions

**Rules version: 1.**

From v0.5 a scenario can have revisions: a copy of it, at one moment, that never changes. A shared
link and a choice point at a revision, never at the scenario, so what someone reads or chose stays
what it was while the scenario goes on being edited
([ADR 0013](adr/0013-scenario-revisions.md)). Revisions land in v0.5's slices 1 to 6
([plan](plan.md#v05-slices)); before slice 6 a chosen scenario froze as
[What choosing freezes](#what-choosing-freezes) says.

### What a revision holds

Everything its result needs, so it can be read without anything else, in two parts:

- **The open part,** which everyone in the organization reads: the scenario's name, the project's
  pricing model, the team (each assignment's category, person or open role, project role, who it
  reports to, weekly hours, allocation and dates, with the names they had), each assignment's
  nominal and effective hours and their total, and the over-allocation observed that day (rule c):
  each person above 100% in a week, with the week, their load and the projects behind it. It holds
  no money.
- **The restricted part,** which only rate access reads (rule j): the rate of each category the team
  uses (fully loaded annual cost or manual cost per hour, and sell rate), the overhead % and buffer %
  in effect (the project's overrides or else the organization's), both terms of the availability
  factor (net annual hours and calendar working hours), the project's price (the fixed price, or the
  budget cap in T&M, rule e) and planned period, the extra costs, and every result line,
  undetermined ones with what was missing, with the budget cap warning. The planned period
  is here, although a project's is open, because in a revision it only prorates recurring costs.
- **Who and when:** its number within the scenario (1, 2, 3…), when it was made, by whom, and why:
  saved on request, shared or chosen.
- **The rules version** above, and the commit of the build that made it.

**Target margin is not in it.** It is a goal, not a cost (rule b): a revision's margin status is
judged against the organization's current target, so it may change colour while its figures stay.

**A revision is never recalculated.** It shows the result, hours and load it stored, under the rules
version it stored. A revision made under the current rules version gives exactly its stored result
when recalculated from its own inputs; the code holds only the current rules, so older revisions are
only shown, never recalculated. The rules version moves on with any change to this file, or to the
national calendar (rule h, a new year included, since dates outside the calendar use its first
year), that changes a result for the same inputs. The code keeps the same number, and a test checks
they are equal; another pins the results of the guide case and the comparison examples with the
rules version, so a result that moves without the version moving fails.

### When one is made

- **On request:** «Guardar revisión» on the scenario page. It needs rate access, since the
  restricted part is part of it.
- **When the scenario is shared or chosen,** automatically, before the link is given or the choice
  made.
- **Never on a save:** editing a team and autosaving make no revision.

A revision is of the scenario as saved: the page saves what is left to save first. When nothing in
it would differ from the scenario's latest revision (team, names, hours, rates, settings, price,
period, extra costs and rules version alike), no new one is made and the latest is used again. The
load observed is not compared: it comes from other projects' chosen scenarios, so the reused
revision keeps the load known when it was made (rule c). A revision of an empty team may be saved and shared; it cannot be chosen. Visitors cannot share,
since nobody else can open their copy; they open the revisions of the demo and of their copy
([Sharing a revision](#sharing-a-revision)).

**«Guardar revisión» asks first.** It reads from the server, writing nothing, the scenario's latest
revision with its stored net margin and whether the scenario as saved holds what that one holds, by
the comparison above (a rate may have changed elsewhere since the page loaded). When it does and no
edit waits to be saved, it says «Sin cambios desde la revisión N» and asks nothing. Otherwise it
asks to confirm, showing the latest revision next to the one it would make: the next number with the
net margin the page shows (the first revision has no latest to show). Confirmed, it saves what is
left first, as above; the save compares again, so a change made meanwhile is never lost and a
revision is never made twice, and its answer names the revision it made or used again.

**On a chosen scenario,** sharing gives its chosen revision. «Guardar revisión» makes a revision of
the team as saved, with the current values, and leaves the choice where it was; choosing that new
revision then moves it, as below.

**In the demo** the seed writes the revision each chosen scenario points at and one derived
alternative, to show both. A visitor's copy copies them with new ids, like the rest of the template
([ADR 0011](adr/0011-saving-edits-and-the-visitor-copy.md)).

### Sharing a revision

A revision's link is `/revisions/<id>`. It opens only for signed-in members of its organization; for
anyone else it does not exist, as another organization's scenario does not. There are no public
links and no exported document in v0.5 ([ADR 0015](adr/0015-roles-and-invitations.md)). The page is
read only but for «Elegir esta revisión» ([Choosing a revision](#choosing-a-revision)). It says
which revision it is, who made it and when, from slice 6 whether it is the chosen one, and, when
the scenario has a newer revision, says so and links to the latest, without saying what changed. It links to its scenario, and compares nothing with it: what changed since is
the [change check](#choosing-a-revision), when an older revision is chosen. With rate access it
shows the small category warning (rule j) against today's headcount, as wherever a rate is read.

**Without rate access** it shows the open part: the team, the dates, the hours and the load. The
database returns no restricted part, so no rate, cost, price, extra cost, margin or margin status.
Effective hours come from the open part, so everyone reads the same hours for a revision, whatever
Config says today.

**Visitors** open the revisions of the demo template and of their own copy, as they open its
scenarios ([ADR 0011](adr/0011-saving-edits-and-the-visitor-copy.md)): a template revision's link,
followed by a visitor who has a copy, leads to their copy of it. Nobody else reaches a copy, so
this shares nothing.

### Choosing a revision

From slice 6 choosing points at a revision; FrozenRate and FrozenCostConfig are retired, and slice 6c's migration 0017 dropped them and validated the check that a scenario is chosen exactly when it points at a revision.

- **Choosing a scenario** chooses its latest revision, made first if none matches it (see above).
- **Choosing another revision** of a scenario, chosen or not, moves the choice to it, from the
  revision's page («Elegir esta revisión»). It always asks to confirm first, since it may replace
  the project's chosen scenario (rule i), and lists what changed since the revision was made, or
  says nothing did. This is the **change check**: it compares the revision with what would be saved
  today.
  - **The team:** the scenario has been saved since with a different team: how many assignments
    were added, removed or changed (category, person or open role, project role, who it reports
    to, weekly hours, allocation or dates; a name changed elsewhere does not count). That team is
    kept, and is what the editor shows again if the revision is unchosen.
  - **The extra costs:** the scenario's have been saved since and differ.
  - **Load:** each person, by the name the revision stored, who is over-allocated now in some of
    the revision's weeks but was in none then, or the other way round (rule c), with how many
    weeks. Now is the revision's own team against today's chosen scenarios of other projects; then
    is the load it stored.
  - **Rates:** each category of the revision's team whose cost or sell rate now differs, then and
    now, or that has no rate now.
  - **The project's conditions:** price (or budget cap), planned period, pricing model, overhead %
    and buffer % in effect, and both terms of the availability factor (net annual hours and the
    calendar's working hours), since they move a result as a rate does.
  - **The rules version,** when the revision's is older than the current one.

  Nothing in the list blocks choosing: the revision keeps the values it was made with. The money
  items (extra costs, rates, price, overhead and buffer) need rate access, which choosing needs
  anyway. **Choosing a scenario from its page shows no check:** the revision it reuses holds the
  same team, rates and conditions by definition, and the editor already shows that team's load
  today.

- **The two face to face.** Before what changed, confirming a choice, of a scenario or of a
  revision, shows the one that leaves and the one that enters. The one that leaves is the
  project's chosen revision, of another scenario (rule i) or another revision of the same one;
  none when the project has no chosen scenario, or when its chosen revision is the one asked
  for, which choosing would not change. Each side says its scenario's
  name as it is today, the revision's number and its net margin, amount and %, with its margin
  status judged against the organization's current target (rule b). A revision's side reads its
  stored result, never recalculated; choosing a scenario enters with the result the page shows,
  which is what the revision it makes or reuses holds. A net margin the revision could not
  determine (rule k, a missing price) says so instead of a figure, and has no status. Every
  figure is money: the database returns the sides only with rate access, which choosing needs
  anyway, and refuses the check without it.

- **What reads the chosen revision:** the scenario page, Inicio, the comparison, occupancy and the
  weekly load of other projects all read a chosen scenario's chosen revision, its result and its
  team, not its saved team and current values. Its team cannot be edited while it is chosen, as
  today.
- **Unchoosing** removes the pointer only: the revision stays, and so do the others.
- **Chosen before slice 6:** a backfill gave each scenario chosen then a revision from its frozen
  rows (or, without them, from the values it was costed with that day), with the team, price,
  planned period and extra costs it had, so no result moved. Nobody made it, so it has no author and
  says it was migrated, not «antiguo miembro». One the engine could not cost (a date outside the
  calendar) was unchosen instead. The backfill ran in production's deploy and is retired, and slice
  6c's validated check keeps a scenario chosen exactly when it points at a revision, so the app reads
  no other case.
- **Rules that block choosing are today's,** applied to the revision: rate access, no undetermined
  staff cost in its stored result (a category without a rate then, rule k), and a team that is not
  empty ([Choosing a scenario](#choosing-a-scenario)). A stored revision was costed, so its dates
  are never outside the calendar. Choosing the revision already chosen is refused as changing
  nothing, and one asked for on a page showing an older version of the scenario is a conflict. A
  viewer is not offered it and the server refuses them, reading the role again inside the
  transaction; visitors choose in their copy, a template revision's link leading to their copy's.
- **Where it shows:** the revision's page says «Revisión elegida» when it is the chosen one, and
  names and links the chosen revision when it is another of the scenario's; the scenario's list of
  revisions marks the chosen one.

### Derived alternative

«Proponer alternativa» on a revision makes a new draft scenario of the same project, from the
revision's team and extra costs, as duplicating does from a scenario
([Duplicating a scenario](#duplicating-a-scenario)): new ids, the same team tree, people as they
are, costed with the current values, at most 20 scenarios per project, and rate access needed. It
records the revision it came from, who made it and when, and opens in the editor. Its name is the
scenario's name as the revision stored it, which is what its reader saw, followed by
« (alternativa)» (« (alternative)» in English), numbered like a copy's. The revision and its
scenario never change: an alternative is a proposal next to them, which can be compared, shared
and chosen like any scenario. A person deactivated or moved to another category since the
revision stays on the alternative, as on a copy; a category without a rate today leaves its line
undetermined (rule k), since the alternative is costed with the current values.

- **Who is offered it:** whoever reads the revision with rate access and may edit, a member or the
  owner. A viewer and a page with `?access=none` read the revision only, and the server refuses
  them too; the member's role is read again inside the transaction, so one made a viewer a moment
  before is refused.
- **Visitors** propose in their copy, as they duplicate: a visitor without a copy gets one in the
  same transaction, and the alternative is of their copy's revision, by nobody.
- **It asks first:** what it makes, the revision it starts from, the name the draft would have
  now, and whether it will wait under «Por decidir», which only the chosen revision's alternatives
  do. Only the confirmation writes.
- **The alternative's page says where it came from:** «Alternativa de la revisión 2 de Plan A»,
  linking to it, then who proposed it and when. Who and when are open data, read the same with or
  without rate access.

### A scenario's revisions, side by side

The scenario's **revision history**, on its card's «Historial» tab and on each revision's page,
lists its revisions newest first (not the page's undo history, [History, undo and redo](#history-undo-and-redo)): who made each, why and when, and where an alternative came from. That much is open
data, read the same with or without rate access.

**With rate access** each revision also shows its stored net margin, in euros and as a %, and its
**difference**: its net margin minus that of the revision numbered just before it, in cents, so a
positive difference is a better margin. Its status is not repeated there: the chosen one is marked,
and a revision's own page judges it against today's target (rule b). Revision 1
has no difference, and neither has a revision when its net margin or the previous one's is
undetermined ([Partial results](#partial-results)): it would be a figure made from a missing one.
Revisions are numbered without gaps ([Retention](#retention)), so the previous one is always
there. The figures are the stored ones, never recalculated, whatever rules version made them.

On a revision's page, whoever may choose (see [Choosing a revision](#choosing-a-revision)) is
offered «Elegir» on each other revision that is not chosen; the page's own revision is offered it in
its decision box. The scenario's card links each revision to its page, where it is chosen: choosing
there never mixes with the team being edited.

**Without rate access** the database returns no restricted part, so the list shows no figure and
offers no choice.

### Retention

A revision lives as long as its scenario: deleting the scenario, its project or the organization
deletes its revisions, and a derived alternative then keeps that it came from a deleted revision.
Deleting an account leaves its revisions and alternatives without an author, shown as «antiguo
miembro». No revision is deleted on its own, and none is ever updated, so a scenario's revisions
are always numbered 1, 2, 3… without gaps.

### Revision examples

These become the tests of `src/lib/revisions` and of the revision slices. Plan A is the guide case's
team, Plan B Plan A with a Junior Developer at 100% instead of the Frontend Developer, as in the
[comparison examples](#comparison-examples): fixed price of 200,000 €, target margin 25%. Each case
starts from revision 1 of Plan A, saved as the first row says while Plan A is a draft, unless it
says otherwise.

| Case                | What happens                                                                                   | Revision                                                                                   | Scenario or other result                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Saved               | «Guardar revisión» on Plan A                                                                   | Revision 1: total cost 139,791.05 €, net margin 60,208.95 € (30.10%), green, 2,437.5 hours | Plan A unchanged                                                                       |
| Nothing changed     | Plan A is shared right after                                                                   | Revision 1 is used again: its link is shared                                               | No revision 2                                                                          |
| Rates change        | The Senior Developer's fully loaded annual cost goes up                                        | Revision 1 still costs 139,791.05 €                                                        | Plan A, a draft, costs more                                                            |
| Target changes      | The organization's target margin goes from 25% to 35%                                          | Revision 1 still has a net margin of 30.10%, now amber                                     | Plan A amber too                                                                       |
| Config changes      | Net annual hours change in Config                                                              | Revision 1 still has 2,437.5 effective hours, with and without rate access                 | Plan A's hours move                                                                    |
| Without rate access | A viewer opens revision 1's link                                                               | Team, dates, 2,437.5 effective hours and the load; no money                                |                                                                                        |
| Derived alternative | A member proposes an alternative from revision 1 and swaps the Frontend Developer for a Junior | Revision 1 unchanged                                                                       | «Plan A (alternativa)», derived from revision 1, costs 126,761.04 €, as Plan B         |
| Old revision chosen | Plan A is edited and saved without the DevOps Engineer; then revision 1 is chosen              | Revision 1 is chosen, with its 139,791.05 €; the check lists the team saved since          | Plan A's saved team, without the DevOps Engineer, comes back if revision 1 is unchosen |
| Price changes after | Revision 1 is chosen; then the project's price becomes 210,000 €                               | Revision 1 still has revenue of 200,000 € and a net margin of 60,208.95 €                  | Choosing a new revision of Plan A gives the new price; the check would list the price  |
| Rules move on       | A change to this file moves the rules version to 2                                             | Revision 1 keeps its result and rules version 1                                            | Choosing it now lists the older rules version                                          |
| Unchosen            | Revision 1 is unchosen                                                                         | Revision 1 stays                                                                           | The project has no chosen scenario                                                     |

## Configuration per organization

Each organization creates its own categories and sets every number. A salary can be entered per year
or per month with the number of payments, 12 or 14 (2,100 €/month × 14 = 29,400 €/year).

From v0.3 a signed-in member with rate access creates and edits categories on any project's page
(«Categorías y costes»), since they belong to the organization, not to the project. A category is
created with its whole rate: name, salary, social security %, other yearly costs, an optional manual
cost per hour and its sell rate; a new one starts with the template's 31% and 3,000 €. Editing a
rate costs every scenario that is not chosen with it at once; chosen ones keep what they froze (rule
b). A category without a rate, which the editor never creates but an older organization or the
import of a people file may hold, is pending (rule k): its row says what it misses in one cell,
never a 0, and offers to complete it, and the card's head counts it. Completing it gives it one. Its
cost and sell rate are written together, so "Pendiente" always means both are missing.

Without rate access the card does not show: which categories lack a rate is itself restricted.
Deleting a category is not offered yet. From v0.3 an
organization starts empty, with the Consultancy template's Config and CostConfig and no categories,
or as a member's adopted visitor's copy ([ADR 0012](adr/0012-sign-in-and-membership.md)). From
v0.6 its categories and people can also come from a spreadsheet
([Importing a spreadsheet](#importing-a-spreadsheet)); a category without a rate can then exist,
created by the people file. A scenario's team can start from an
[example team](#starting-from-an-example-team); templates for other sectors wait for evidence.

The Consultancy template, also used by the demo organization (Madrid, 2026, indicative). The demo's
first scenario is the guide case team, costed with the 2027 calendar rather than the guide case's
1,984 hours, so its figures differ slightly from the table below:

| Category           | Gross annual | Fully loaded | Cost per hour | Sell rate per hour |
| ------------------ | -----------: | -----------: | ------------: | -----------------: |
| Senior Developer   |     52,000 € |     71,120 € |       45.88 € |               65 € |
| Junior Developer   |     27,000 € |     38,370 € |       24.75 € |               35 € |
| Frontend Developer |     42,000 € |     58,020 € |       37.43 € |               52 € |
| DevOps Engineer    |     50,000 € |     68,500 € |       44.19 € |               62 € |
| Project Manager    |     55,000 € |     75,050 € |       48.42 € |               70 € |

Template values: social security 31%, other costs 3,000 € a year, 1,550 net hours, overhead 15%,
buffer 10%, target margin 25%.

## Importing a spreadsheet

From v0.6 a member with rate access imports the organization's categories with their rates, and
its people, from two CSV files instead of typing them
([ADR 0016](adr/0016-spreadsheet-import.md)). It imports every row of a file or none. The checks
live in one pure module, `src/lib/import`, which the page and the Server Action both run. It
returns codes with the row, the column and the value, never text: the page words them through
next-intl, and tests assert the codes.

### The two files

Categories come first, since people name theirs; the people file can also be imported alone,
later. The template's columns are below. A header matches a field by its Spanish or English name,
ignoring case, accents, spaces, underscores and hyphens, so «Salario bruto anual» matches
`salario_bruto_anual`. The member can match any other column by hand or leave it out.

Categories, one row per category. A category that exists without a rate (rule k) counts as new for
the rate's columns: the row gives it its whole rate.

| Column                 | English                | Needed             | When empty on a new category | When empty on an existing one |
| ---------------------- | ---------------------- | ------------------ | ---------------------------- | ----------------------------- |
| `categoria`            | `category`             | Always             | Error                        | Error                         |
| `salario_bruto_anual`  | `gross_annual_salary`  | For a new category | Error                        | Keeps its salary              |
| `seguridad_social_pct` | `social_security_pct`  | No                 | 31%, with a warning          | Keeps its social security %   |
| `otros_costes_anuales` | `other_yearly_costs`   | No                 | 3,000 €, with a warning      | Keeps its other costs         |
| `tarifa_venta_hora`    | `sell_rate_per_hour`   | For a new category | Error                        | Keeps its sell rate           |
| `coste_hora_manual`    | `manual_cost_per_hour` | No                 | None: the cost is derived    | Keeps its manual cost or none |

People, one row per person:

| Column            | English        | Needed | When empty on a new person    | When empty on an existing one |
| ----------------- | -------------- | ------ | ----------------------------- | ----------------------------- |
| `nombre`          | `name`         | Always | Error                         | Error                         |
| `categoria`       | `category`     | Always | Error                         | Error                         |
| `jornada_semanal` | `weekly_hours` | No     | Config's default weekly hours | Keeps their weekly hours      |
| `area`            | `area`         | No     | None                          | Keeps their area              |

An empty cell never erases a value. A person's `active` is never in the file: a new person starts
active and an existing one, active or not, keeps theirs. The people file has no salary column, and
a column left out is dropped as the file is read: it is never sent, shown again or put in the error
report, so a column that holds individual salaries goes nowhere.

The import template is one CSV per file, in UTF-8 with a byte order mark, separated by `;`, with the
Spanish headers in the order above and two synthetic rows, the figures of the table above:
`Senior Developer;52.000;31;3.000;65;` and `Project Manager;55.000;31;3.000;70;` for categories,
and `Persona 01;Senior Developer;40;` and `Persona 02;Project Manager;40;` for people.

### Reading a file

- **Encoding:** UTF-8, with or without a byte order mark. A file that is not UTF-8 is refused whole.
- **Shape:** a header row and from 1 to 500 rows. An empty file, a header alone or more than 500
  rows refuse the file whole, and so does a file over 1 MB, before it is decoded. Blank lines are skipped. A row with more or fewer cells than the
  header is an error. Rows are numbered as a spreadsheet shows them: the header is row 1.
- **Separator:** `;` or `,`, the one that splits the header outside quotes; when both do, `;`.
  Quoted cells may hold either, and line breaks. A quote that never closes refuses the file whole,
  since every row after it would read as part of one cell.
- **Columns:** each field matches one column at most; a second column with the same name is left
  out until the member matches it by hand. Every field the file needs must be matched before the
  rows are checked.
- **Cells** are trimmed before any check.
- **Amounts** read as the forms read them: with `;`, as in Spanish (`52.000,50`: the comma is the
  decimal mark and a point may group thousands); with `,`, as in English (`52000.50`, or `"52,000.50"`
  quoted). The euro sign is ignored. From 0 to the largest amount the database holds, with at most
  two decimals: a written 0 is a value, never a missing one.
- **Social security** reads as an amount with an optional `%`, from 0 to 100% with at most two
  decimals: stricter than the category form, which accepts up to 999.99%.
- **Weekly hours** read as the person form reads them, with a comma or a point and at most two
  decimals, above 0 and up to 168, in either file.
- **Names and areas:** 1 to 100 characters.

### Checking rows

Each row is ready, has a warning, or has an error. Only errors stop the import.

| Status  | Spanish | When                                                                                                                                                                                                                                                                                                                |
| ------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ready   | Lista   | Every cell it needs reads well                                                                                                                                                                                                                                                                                      |
| Warning | Aviso   | A new category's empty social security % or other costs take the template's value; a person's category does not exist and will be created without a rate (rule k)                                                                                                                                                   |
| Error   | Error   | The row has the wrong number of cells; a required cell is empty or does not read as its kind; a value is out of bounds; its name repeats an earlier row of the same file; or its name, or a person's category, matches two or more that exist. Each error names its row, its column and what kind of value it needs |

Names are compared ignoring case and surrounding spaces, in the file and against what exists, so
«senior developer» updates «Senior Developer» and keeps the existing spelling. Two people rows that
name the same missing category in different case create it once, spelled as the first row spells
it. People who are not active still count as existing. The review counts the rows that create and
the rows that update, and the member can fix a cell there or fix the file and upload it again. The
rows with errors can be downloaded as a CSV: the row number, the matched columns and what to fix,
with a leading `'` on any cell a spreadsheet would run as a formula.

### Importing

One Server Action per file, inside one transaction in `withOrganization`: it checks every row again
and writes all of them, or refuses and writes none. A person's missing category is created in the
same transaction, without a rate. After the import:

- Rule j's count changes wherever people arrive or leave: a category a person moves to can become
  small, and so can the one they leave.
- Updating a rate costs every scenario that is not chosen with it at once; chosen ones keep their
  revision (rule b).
- A category created without a rate is pending (rule k). Inicio lists its missing cost once a
  scenario uses it, as for any category without a rate
  ([Pending corrections](#pending-corrections)).

Only owners and members, who have rate access, import. A viewer is not offered it and the server
refuses it. Visitors of the demo are not offered it either, on purpose: their copy has rate access
(ADR 0011), but the demo stays synthetic and anonymous.

### Import examples

The next slice turns these into unit tests of `src/lib/import`. Each row is a file of its own, with
the template's header and `;`. The organization holds «Senior Developer» (52,000 €, 31%, 3,000 €,
65 €/h), «Project Manager» (55,000 €, 31%, 3,000 €, 70 €/h), «Cloud Architect» without a rate, and
the person «Persona 01», a Senior Developer at 40 hours a week. Config's default weekly hours are 40.

| File       | Rows                                          | Result                                                                                                                                        |
| ---------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Categories | `Senior developer;55.000;;;;`                 | Ready: updates «Senior Developer»'s salary to 55,000 €, keeps 31%, 3,000 € and 65 €/h                                                         |
| Categories | `QA Engineer;38.000;;;45;`                    | Warning: creates it with 31% and 3,000 € from the template and 45 €/h                                                                         |
| Categories | `QA Engineer;38.000;31;3.000;;`               | Error: a new category needs its sell rate                                                                                                     |
| Categories | `Cloud Architect;60.000;31;3.000;80;`         | Ready: gives «Cloud Architect» its whole rate                                                                                                 |
| Categories | `Cloud Architect;60.000;31;3.000;;`           | Error: a category without a rate needs its sell rate, as a new one does                                                                       |
| Categories | `Data Engineer;52.000,5,0;31;3.000;64;`       | Error: the salary does not read as an amount                                                                                                  |
| Categories | `UX Designer;40.000;131;3.000;55;`            | Error: social security must be between 0 and 100%                                                                                             |
| People     | `Persona 01;Project Manager;32,5;`            | Ready: moves «Persona 01» to Project Manager at 32.5 hours a week; «Senior Developer» loses a person and «Project Manager» gains one (rule j) |
| People     | `Persona 02;Data Engineer;;`                  | Warning: creates the category «Data Engineer» without a rate, and the person at 40 hours                                                      |
| People     | `Persona 03;Project Manager;40;` on rows 2, 3 | Row 2 ready; row 3 an error that repeats row 2. The file imports nothing                                                                      |

## Guide case

The first test of the costing engine. Fixed price of 200,000 € over 26 weeks, from 1 April to
29 September 2027 (130 working days, no national holiday on a weekday): Senior Developer at 100%,
Frontend Developer at 100%, DevOps Engineer at 50%, Project Manager at 50%, all at 40 hours a week,
and cloud at 1,000 € a month with no dates of its own, so it spans the project (the seed sets no
planned period, so these figures stay pinned). Calendar working
hours are 1,984. Figures are rounded to the euro here; the test pins the exact cents.

| Line                                 |                  Amount |
| ------------------------------------ | ----------------------: |
| Staff cost (2,437.5 effective hours) |               105,318 € |
| Cloud                                |                 5,967 € |
| Direct cost                          |               111,285 € |
| Overhead                             |                15,798 € |
| Buffer                               |                12,708 € |
| Total cost                           |               139,791 € |
| Direct margin                        |        88,715 € (44.4%) |
| Net margin                           | 60,209 € (30.1%), green |
| Effective rate                       |               82.05 €/h |

Staff cost by category (cost per hour rounded for display; cost to the cent, as the engine returns
it):

| Category           | Effective hours | Cost per hour |             Cost |
| ------------------ | --------------: | ------------: | ---------------: |
| Project Manager    |          406.25 |       48.42 € |      19,670.36 € |
| Senior Developer   |           812.5 |       45.88 € |      37,280.65 € |
| Frontend Developer |           812.5 |       37.43 € |      30,413.71 € |
| DevOps Engineer    |          406.25 |       44.19 € |      17,953.63 € |
| **Staff cost**     |     **2,437.5** |               | **105,318.35 €** |

Staff cost uses the exact cost per hour (45.8838… €/h for a Senior Developer), not the rounded
45.88 € of the template table. Cloud is five whole months and 29 of September's 30 days. For
reference, the same team billed as T&M would bring 148,688 €.

## Invariants

Property-based tests (fast-check) check these on random scenarios:

- A full year at 100%, in the reference year and at the default weekly hours, costs exactly the
  category's fully loaded annual cost.
- Adding an assignment never lowers the cost.
- With a fixed price, more cost always means less margin.
- The `reports to` tree never has cycles.
- The staff cost of each category is its exact cost rounded once, and staff cost is their sum, never
  more than half a cent per category away from the exact total.
- With revenue above zero, the effective rate is positive before rounding (without effective hours
  there is none).
- Filling in a partial result's missing rates, price and planned period never changes a line it had
  determined, nor its hours.

And on random sequences of changes, undo, redo and saves (see
[Editing a scenario](#editing-a-scenario)):

- An accepted change never leaves a cycle or the same person twice.
- Applying an accepted change's inverse gives back exactly the team before it, unless it places
  again a person who is now inactive or in another category, and then it is rejected.
- Applying what is left to save to the last saved team gives exactly the current team.

And on random names, for [duplicating a scenario](#duplicating-a-scenario): the copy's name is
always one the project does not have, within 100 characters. A DB test checks that a non-chosen
scenario and its copy give the same cost and margin, with the same team tree.

And on random scenarios, for [revisions](#revisions): recalculating a revision from its own inputs,
under its rules version, gives exactly its stored result, and its open part holds no money.

And on random rows, for [importing a spreadsheet](#importing-a-spreadsheet): rows written as the
import template writes them and read back give the same rows, every amount to the same cents; an
empty cell never changes a stored value; and a file with one error writes nothing.

## Out of scope for v1

Productivity by seniority and cost per deliverable, real availability and skills beyond
over-allocation, schedule effects (more people do not always finish sooner), and a hidden per-person
cost adjustment. The model can take each of them by adding a field.
