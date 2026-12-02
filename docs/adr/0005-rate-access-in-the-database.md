# 0005. Rate access is enforced by the database

- **Status:** accepted
- **Date:** 2026-10-14

## Context

Inside an organization, only some people may see rates, costs and margins: managers and directors,
per the [plan](../plan.md). Everyone else sees projects and teams only, and the costs of a small
category reveal salaries ([domain rule j](../domain.md#rules)). [ADR 0004](0004-tenant-isolation-with-rls.md)
separates organizations in the database, but within one organization any query returns every
column. The review of the database foundation ([0001](../reviews/0001-database-foundation.md),
decisions A and B) left open who enforces rate access. No table exists yet, so the choice only
shapes the schema of v0.1.

## Decision

The database enforces rate access, the same way it enforces tenancy: a forgotten condition returns
no rows instead of salaries.

- **Money lives in its own tables.** Rates, costs, prices and margin settings move out of the
  structural entities into restricted ones: `CategoryRate`, `CostConfig`, `ProjectPricing`,
  `FrozenRate`, `FrozenCostConfig` and `ExtraCost` ([domain](../domain.md#entities)), and from v0.5
  `scenario_revision_money` (see the 2026-11-23 amendment). Config,
  categories, people, projects, scenarios and assignments carry no money, so everyone in the
  organization reads them.
- **A second policy key.** Restricted tables use
  `organization_id = app.current_organization_id() and app.has_rate_access()`, for reading and
  writing. The function is true only when the transaction-local setting `app.rate_access` is exactly
  `on`. Unset, empty (as it is on a pooled connection after an earlier transaction) or anything else
  is false, so restricted tables fail closed too. Like every function, it is executable by
  `squadio_app` only through an explicit grant.
- **One access context.** `withOrganization` takes an access context (organization id and rate
  access) instead of a bare id, and sets both settings in the same transaction. The context is built
  in one place, from the signed-in member's role in the organization (Better Auth, when auth lands).
  Until then, tests and seeds build it explicitly.
- **Actions that touch money need rate access.** Choosing a scenario (which writes its frozen rates
  and frozen cost config, rule b), creating or deleting a category or a project, and deleting a
  scenario all write or cascade into restricted tables. Postgres runs foreign key cascades without
  RLS, so the app checks rate access before these actions and the UI does not offer them without it.
  Without rate access, people can still build teams: create scenarios and edit assignments.
- **Derived money is money.** Totals, margins, the effective rate and the margin status colour come
  from restricted data. They are computed only with rate access, never sent without it, and any
  cache of them (`'use cache'`) includes rate access in its key and tags.
- **The guard test knows the restricted tables.** It keeps a list of them and fails if one does not
  use the restricted policy, or if a `numeric` column (money, rule g) sits in a table outside the
  list. Open columns that hold hours or percentages are on an explicit allowlist, or are integers.
  Another database test checks that every restricted table returns no rows and rejects writes
  without rate access, also on a connection reused after a transaction that had it.
- **The app does not send what the user cannot see.** Server code builds separate data for users
  with and without rate access. The database is the backstop, not the only layer.

## Alternatives considered

- **Enforce it in the app only,** with one data-access layer returning two shapes of each entity:
  simpler, and no extra tables, but one forgotten field or query leaks salaries and nothing catches
  it. ADR 0004 rejected the same approach for tenancy.
- **Column-level privileges for a second database role:** Postgres can hide columns per role, but
  the app would need two connection pools and a role switch per request, and `select *` would fail
  instead of returning safe data.
- **Views that blank cost columns:** every query must remember to use the view, which is the same
  weakness as the app-only option.

## Consequences

- More tables and joins: loading a scenario's costs joins the structural tables with their
  restricted counterparts.
- `calculateScenario` runs only with rate access, since it needs rates. Without it the UI shows
  teams, hours and over-allocation, which need no money.
- Health checks split in two. Structural ones (over-allocation, seniority mix, PM ratio, single
  points of failure) work for everyone; cost and margin ones need rate access. The AI payload
  ([ADR 0003](0003-structure-not-people.md)) for a user without rate access carries no cost bands
  and no margin status.
- The "fewer than 3 people" warning (rule j) stays in the app: it protects users who do have rate
  access from sharing a revealing number.
- Starting templates hold indicative salaries, so their money is restricted too (review decision D).
- Better Auth's member roles have to map to rate access when auth lands (v0.5); until then the
  access context is explicit.

## Amendments

- **2026-10-21:** `FrozenCostConfig` joins the restricted tables. Choosing a scenario now also
  freezes its overhead %, buffer % and availability factor ([domain rule b](../domain.md#rules)),
  and overhead and buffer are money settings, so they live with the frozen rates. The availability
  terms are hours, not money, but they are frozen together in the same row; without rate access, a
  chosen scenario's effective hours use the current Config instead. The decision itself is
  unchanged.
- **2026-10-21:** The small category warning of rule j counts active people: it shows for a category
  with 1 or 2 of them, not for one with none ([Small categories](../domain.md#small-categories)).
  It still needs rate access to be seen, like the costs it is about.
- **2026-10-21:** Until sign-in lands in v0.5, the app serves one access context: the demo
  organization, with rate access, to anyone who opens it. Its data is synthetic and its template
  figures are already public in [domain.md](../domain.md), so nothing real is exposed; production
  holds only the demo organization until then. The context is built in one place,
  `currentAccessContext()` in `src/db/access.ts`, which v0.5 replaces with the signed-in member's.
  The scenario page will take `?access=none` to show the state without rate access, so this ADR
  can be seen without sign-in. The decision itself is unchanged.
- **2026-10-27:** Before sign-in there are two access contexts: the demo template and a visitor's
  copy of it, found through an anonymous cookie
  ([ADR 0011](0011-saving-edits-and-the-visitor-copy.md)). Both have rate access. They are built in
  one module, `src/db/access.ts`: `accessContextFor` for pages and `editContextFor` for saves, which
  have no rate access. `currentAccessContext()` becomes async and moves to the server-only
  `src/db/request-access.ts`, where it reads the cookie; the earlier amendment's
  `src/db/access.ts` now names that module. `?access=none` still only takes rate access away.
  Editing a team needs no rate access; choosing a scenario still does. The decision itself is
  unchanged.
- **2026-10-28:** The scenario page recalculates cost and margin in the browser on every change
  (v0.2, slice 3), so the page now receives the engine's inputs, not only its result. With rate
  access these are each category's fully loaded annual cost or manual cost per hour, its sell rate,
  the project's price and the cost settings: the engine's inputs, never the stored salaries and
  social security they come from (`ScenarioBasis` in `src/lib/scenarios/scenario-view.ts`). They
  cover every category of the organization and every small category (rule j), not only those the
  team uses, so that adding someone of another category recalculates and warns. Without
  rate access the page receives the hours inputs only, which hold no money, as the loader's DB test
  checks. The decision itself is unchanged: what a user without rate access can reach is still
  decided by the database.
- **2026-10-28:** `frozen_rates` and `frozen_cost_config` land as restricted tables (migration
  0006), with the `rate_access` policy and FORCE ROW LEVEL SECURITY like the others. Choosing and
  unchoosing check rate access before they write, and the policies refuse the writes anyway. The
  backfill of migration 0007 runs as the owner, which FORCE subjects to the policies, so it sets
  each organization's context with rate access in turn.
- **2026-10-29:** Sign-in moves to v0.3 ([ADR 0012](0012-sign-in-and-membership.md)): the access
  context comes from the signed-in member, and until invitations (v0.5) the only member of an
  organization is its owner, with rate access. The decision itself is unchanged.
- **2026-11-03:** The member's context lands in `src/db/access.ts`, next to the visitor's:
  `memberOf` resolves the session's membership, `capabilitiesFor` (`src/lib/membership`) maps the
  owner, v0.3's only role, to rate access, and `memberAccessContext` and `memberEditContext` build
  the page's and the write's contexts, both with the member's rate access; `?access=none` still
  only takes it away. A role v0.3 does not know gets no context at all
  ([ADR 0012, amendments](0012-sign-in-and-membership.md#amendments)). The decision itself is
  unchanged.
- **2026-11-23:** v0.5 adds revisions ([ADR 0013](0013-scenario-revisions.md)). Their money, in
  `scenario_revision_money`, joins the restricted tables and the guard test's list; their open
  part, `scenario_revision`, holds structure and hours only, and its strict Zod schema has no money
  field, since the guard test cannot see money inside JSON. Choosing a scenario writes a revision
  instead of frozen rows, still with rate access only; `FrozenRate` and `FrozenCostConfig` are
  retired in v0.5's slice 6, once every chosen scenario has its revision, and then dropped. Roles
  arrive with [ADR 0015](0015-roles-and-invitations.md): the owner and members have rate access,
  viewers do not, and a viewer's transactions are read only, so a viewer cannot edit teams although
  the rest of this ADR allows it without rate access. The decision itself is unchanged.
- **2026-11-24, slice 6c:** `frozen_rates` and `frozen_cost_config` are dropped (migration 0017),
  so the restricted tables are `cost_config`, `category_rates`, `project_pricing`, `extra_costs`
  and `scenario_revision_money`. A revision's restricted part replaces them, still with rate
  access only. The decision itself is unchanged.
- **2026-12-02, v0.7 slice 18:** confirming a choice shows the revision that leaves and the one
  that enters, each with its net margin and margin status ([domain](../domain.md#choosing-a-revision)).
  Both are derived money: `src/db/choice-sides.ts` reads them from `scenario_revision_money` and
  `cost_config` only, so without rate access they come back empty, whatever the caller checked
  first, and the check that returns them refuses without it. A database test reads them on a
  connection reused after a transaction that had rate access. The decision itself is unchanged.
