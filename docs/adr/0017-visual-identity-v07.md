# 0017. Visual identity v0.7

- **Status:** accepted
- **Date:** 2026-11-26
- **Amends:** [ADR 0014](0014-visual-identity.md)

## Context

After v0.6 the owner found the app too busy: three stacked bars over the scenario editor (the app's
top bar, the scenario's header and the view bar), four KPI cards on Inicio that said little, and
pages that each laid out lists, checks and states their own way. On 2026-11-26 the owner and Claude
ran a visual lab, a local branch that was never pushed, and the owner reviewed it live, screen by
screen, in eleven rounds: the editor, the result, the history, the revision page, Inicio, the
projects and people lists, the project page, the import and the start of an organization.

Three directions were shown first as mock-ups: "Instrumento" (dense, cool grey, mono figures),
"Papel" (cream, a serif, ledger rules) and "Fichas" (one rounded face, soft shadows, a colour per
category). The owner kept only Instrumento's single bar and asked to change nothing else of
ADR 0014's look. What settled the rest was a model, not a style: **GitHub**. People who prepare and
choose staffing proposals work as a team on a repository does: "separate what they ask of me from
what this is."

The constraints of ADR 0014 hold: text 4.5:1 and UI components 3:1 in both themes, one primary
button per screen, colour never the only signal, and `src/app/theme-tokens.test.ts` checks every
pair.

## Decision

**The app follows GitHub's model and patterns, on ADR 0014's tokens with three changes: one frame,
figures in the text's face, and a colour for alternatives.**

- **The model.** A scenario is a branch, a revision a commit, an alternative a pull request, and
  choosing a revision a merge. Every scenario shows **one state chip**: Elegido (`chosen`, brand
  solid), Alternativa (`alternative`, the new purple) or Borrador (`draft`, neutral and outlined).
  The words stay the domain's ([glossary](../glossary.md)); GitHub lends the layout, never its
  vocabulary.
- **One frame.** From lg (1024 px) no page has a top bar. The sidebar is the page's banner, sticky
  at the window's height: the logo on top (the wordmark when open, the icon when folded), the
  sections, and at its foot the organization (app pages), the theme switch and the account. App
  pages show their trail above the content only when it has two crumbs or more, since one would
  repeat the heading. Below lg nothing changes: the top bar with its ☰ menu.
- **Figures in Geist with tabular digits, not Geist Mono.** This reverses ADR 0014's "figures in
  Geist Mono": the result, KPIs, tables and fields set amounts in the text's face with
  `tabular-nums`, so columns still line up. Mono stays for codes and references: an error digest,
  an invitation link, an import's column names, a formula.
- **A colour for alternatives.** `--alt` and `--alt-foreground`: a purple, as GitHub marks a pull
  request (light `oklch(0.538 0.2 300)` with white text; dark `oklch(0.72 0.15 300)` with dark text),
  for an alternative's chip, its dot in a timeline and its origin. No other colour, radius, shadow
  or motion token changes.
- **The bench docks under the team.** From lg the bench is no longer a left column: it docks
  under the team, as wide as its column, and only a row of its title, filters and «Añadir al
  equipo…» peeks out. It rises over the canvas on hover or keyboard focus, and a handle on its top
  edge raises it to three quarters of the team until pressed again. Escape folds it however it
  rose, and a drag folds it so the whole canvas takes the drop. Its lanes, one per category, wrap
  rather than scroll across. The Árbol/Tabla switch floats at the team's top end, stacked beside
  the zoom buttons over the tree and flat above the header over the table, so the team has no view
  bar.
- **Two shared patterns.**
  - **List** (GitHub's issues): a search field; one bordered box whose grey header holds tabs with
    counts and the order and filter menus; one row per item; when the filters leave nothing,
    «Ningún … coincide» with «Quitar filtros». Projects and people use it first.
  - **Checks** (a pull request's checks and merge box): a verdict box that holds the main action;
    each issue as an annotation under its row; previous and next issue. Choosing a revision and
    reviewing an import use it.
- **«Primeros pasos»** on Inicio, as GitHub's quick setup: while an organization has steps left,
  a numbered list of them, with only the next step's action primary.

The redesign lands in eleven slices, one pull request each, from `main`: the frame and tokens,
then the list pattern, the scenario card and action bar, the history timeline, the folded result,
the bench dock, the revision page with its merge box, Inicio, the project page, the import and the
start of an organization. Each slice brings its tests and rewrites the ones it changes.

## Alternatives considered

- **Keep the top bar:** it is what stacked three bars over the editor; the sidebar already lists
  the sections, so it can carry the logo, the theme and the account too.
- **The "Papel" or "Fichas" directions:** both changed the type, colour and shape the owner
  approved in ADR 0014 without fixing what was wrong, which was layout and hierarchy.
- **Keep figures in Geist Mono:** tabular digits already align columns; mono made every figure
  look like code and set them apart from the words around them.
- **No colour for alternatives, a grey chip instead:** an alternative is something waiting for a
  decision; it needs to stand out from a draft without borrowing a status colour (green, amber and
  red belong to the margin) or the brand (which marks the chosen one).
- **Port the lab branch as it is:** it was built to be looked at, with tests broken on purpose and
  a local sign-in shortcut; clean slices with tests first keep `main`'s history and checks honest.

## Consequences

- Words that name a scenario's state, and the chips that show it, come from one place, so the
  editor, the revision, the project page and the lists cannot disagree.
- Below lg the top bar stays in the document but hidden from lg, and the sidebar is hidden below
  it: unit tests in jsdom, which applies no media queries, see both and must look inside one
  landmark.
- `--alt` and its foreground join the contrast checks in `theme-tokens.test.ts`.
- A folded sidebar hides the organization until a compact control for it exists (slice 16 built
  it); in the editor and on the revision page the scenario card shows it (slices 3 and 7).
- Data the lab found missing (who chose an older revision and when, a scenario's description,
  alternatives waiting for review on Inicio, one loader for a project's activity, filters in the
  URL) are product decisions taken before the slice that needs them, not part of this ADR.
  Slice 8 took Inicio's (2026-11-30): alternatives waiting for review are listed under «Por
  decidir», with no stored review state, and «Primeros pasos» is worked out on every request. Its
  projects are the list pattern's rows, so the projects table is gone
  ([domain](../domain.md#what-needs-the-reader)).
  Slice 9 took the project's activity (2026-11-30): one loader reads the project's revisions and
  alternatives, and the page says only what is already stored
  ([domain](../domain.md#the-project-page)).
  Slice 11 took the start of an organization (2026-11-30): one form that does not promise the
  template's settings can be changed, since no page edits them yet, and whose chips read the
  template's own constants ([ADR 0012](0012-sign-in-and-membership.md)'s amendment).

## Amendments

### 2026-11-30: the foundations of one design system

The owner held the v0.7 release back until the redesign covers the whole app, and approved a design
system built in a second local lab. Its foundations come first; the components and the screens
follow in slices 12 to 24, and the landing keeps its own sizes until its redesign.

- **Type:** seven sizes, by name, none under 12 px: `caption` (12), `small` (13), `body` (14),
  `heading` (16), `title` (18), `page` (26) and `display` (34 to 52, fluid). Tailwind's own names
  (`text-sm`) and hand-written sizes are gone. `cn` knows the names: to tailwind-merge an unknown
  `text-small` reads as a colour.
- **Measures:** gaps and padding come from 2, 4, 6, 8, 12, 16, 24, 32 and 48 px, written in rem, as
  every other measure is, so the app grows with the reader's text. Px stays for hairlines (borders,
  outlines, a shadow's offset) and the React Flow canvas. Columns have names: `standalone`, `form`,
  `dialog`, `dialog-wide`, `settings` and `page`. Room kept on one side for something drawn over
  the padding is the one exception to the steps.
- **Colour:** `--input` is darker, so a control's border reaches 3:1 in both themes (it was the
  border's grey). There is one red, `--status-bad`: the `destructive` token is gone, and a button's
  `destructive` variant paints it. `--subtle` is a half-strength muted surface.
- **Depth:** panels lose ADR 0014's faintest shadow, because they do not float.
- **Icons:** one per concept, imported by its Lucide name with the `Icon` suffix (ESLint checks it).
- **Motion:** a transition that names no duration or curve takes 120 ms and `ease-snappy`; a
  button's press animates `scale`, and a count follows the same curve.
- **Layers:** `z-raised` (sticks or rises in its place), `z-popover` (floats over a bar) and
  `z-overlay` (covers the page), and no other.
- **Touch:** under a coarse pointer buttons, fields, segments and a menu's items are at least 44 px
  tall, and buttons and segments as wide. The canvas's nodes, which zoom, do not count.
  _(2026-12-12: so are links outside a sentence, by their box or by a hit area around it,
  `tap-area`, and a tap opens a definition.)_
- **Voice:** what failed is told without blame or "we": «No se ha podido… Vuelve a intentarlo.» and
  "… could not be… Try again."

`src/app/design-scale.test.ts` reads the classes of every component but the landing's and refuses a
size, step, px measure, layer or red outside the system; `theme-tokens.test.ts` checks `--input`;
`tests/e2e/touch-targets.spec.ts` measures the 44 px.
Left for later slices: the tree's cards clip their text at a 20 px root font (slice 22).

### 2026-11-30: the design system's site

The system is documented at `/design-system`, in the app and in this repository: a site of its own
would copy the components or wait for a published package, and either way would drift from the app.

- **Static:** no data, no database and no sign-in; every figure is synthetic. Both languages.
- **Its words** are in `messages/design-system`, which only its layout loads, so no page of the app
  carries them.
- **Each section** is «Disponible» (in the app already) or «En diseño» (a later slice brings it), and
  has a code that is written, not counted, so a new section renames none. Pieces «En diseño» stay in
  `src/components/design-system` until a slice builds them in `components/ui`.
- **Out of search engines** until everything in it is «Disponible»; the landing's footer links to it.
- **True to the app:** its samples use the app's components, its own code follows the scale test, and
  `src/lib/design-system/foundations.test.ts` checks every value it shows against `globals.css`.

### 2026-12-01: the base components

- **Boxes, dots and selects** are the system's own (`ui/choice`, `ui/select`), drawn over the native
  controls: the browser keeps the keyboard, the label and the form. The date stays the device's.
- **Tabs on a line** are one component, `ui/line-tabs`, for the scenario's card, the revision's and
  Inicio's sections. All its tabs weigh the same, so choosing one moves none of the others.
- **The result of an action** is a toast (`ui/toast`): one at a time, held by the locale layout so it
  outlives the page that said it, in live regions that are always there. It never takes the focus
  and leaves after 6 s, but a failure stays until it is closed. Errors stay in their field or form.
- **A form's anatomy** is `ui/form-layout`, the same in a side panel and in a dialog. The app's forms
  move to it in slice 15, so P-04 stays «En diseño» until then.

### 2026-12-01: the decision box and the states

- **The decision box** is `ui/decision-box`, with six tones. The screens adopt it in slices 18 to 20.
- **A place that failed, is missing or is empty** is `ui/state-panel` with its `ui/scene`: the screen
  there would be, in outline. It replaces the logo's squares (`EmptyArt`). Its words are the page's
  own, and its heading level is the place's: Inicio's and the people list's have none.
- **The «no access» scene** has no page yet: without rate access the money is hidden, so there is
  always something left to show.
- **Loading** is the outline of what is coming (`ui/skeleton`), still with reduced motion.
- **The connection's band** has no retry: nothing defines what it would send again, and it goes on
  its own.

### 2026-12-01: the project, category and person forms

- **They are `FormPanel`s** (slice 15, part 1), so A-01 to A-03 show the app's own. The team's
  dialogs follow in part 2: P-04 stays «En diseño» until then. A figure's field (`ui/unit-input`)
  and an option's card (`ui/option-card`) are shared.
- **The category's cost per hour** is worked out as one types, through the same reading and formula
  as a save (docs/domain.md): a missing amount shows none, never 0. The manual one is folded away
  unless it has a value or an error.
- **A side panel's footer** keeps its buttons in a row; under 27.25rem they stack.

### 2026-12-01: the team member's dialogs

- **Add, edit and move are `FormPanel`s in a dialog** (slice 15, part 2), so A-04 shows the app's
  own and P-04 is available. Edit has six fields and stays a dialog, the one exception to P-04's
  four: it is opened from the team, and a side panel would cover it.
- **Add lists its options** as radios in groups, each person with today's occupancy, in a list that
  scrolls on its own. Edit and move keep the browser's select.
- **Over-allocation warns before confirming**, in add and edit, and never prevents. It is rule c's,
  week by week and in the team's own words, not the sample's «occupancy today plus allocation»,
  which would contradict the flag the team then shows.
- **A problem is said below its field**, not at the form's end, which may be scrolled out of view.

### 2026-12-01: the settings and the selection to compare

- **The settings pattern** (P-05) is `ui/settings`: titled sections of rows in one box, the control
  at the end, or under it and as wide when the row is narrow. The organization's page and its
  members use it in the `settings` column. Its projects stay a list, since they are not a setting,
  and inviting and the windows that delete or remove keep theirs until slice 20.
- **What opens a delete's window** is the `danger` button, outlined in red. The filled
  `destructive` is the window's own.
- **On a phone** (P-07) those pages have 1 rem at each side, and the start of an organization's button takes
  the width, as a panel's do. The invitation's waits for slice 20.
- **The selection to compare** (A-05): marking a scenario shows a bar that counts, unmarks and
  compares, and with three marked the others are turned off, so nothing asks for «at most three» any
  more. The ticks are still a plain GET's, and what is marked is read from them: the browser may
  bring them back marked. Until one is marked the line that says what to do stays, in the same live
  region. Under a finger a tick's room is 44 px; its box is not drawn larger.
- **The form's id is the client's**, made once per page: Next.js keeps a hidden page in the
  document, and two equal ids would tie one project's ticks to the other's form.
- **Comparing has no button without JavaScript**, which loses nothing: the project's page streams
  its content, so without it there is no scenario to mark either. The comparison page still checks
  the count itself.

### 2026-12-01: the sidebar and its foot

Slice 16, first part, builds the sidebar (N-01), the organization's menu (N-04) and the account's.

- **Folding moves no icon.** Rows keep their height and icons their column, at the middle of the
  56 px rail; what folds is the words. Each icon then says its name in a tooltip, on hover or focus.
- **The foot is the organization, the account and folding**, in that order. The theme is in the
  account's menu, beside the language; without an account, its switch is in the account's place.
- **The theme is a group of menu options there**, not the segmented control the sample drew: a radio
  group inside a menu is not valid ARIA, and Tab would not reach it. Choosing one leaves the menu
  open.
- **Folded, the organization is its initials**, with the same menu. A visitor's demo has nothing to
  open: its initials are a button only so the keyboard reaches the tooltip that says what they are.
- **The editor and the revision page still leave it to the scenario's card**, or it would show twice.
- **What fails at the foot says so beside the sidebar**, floating: a rail has no room for a sentence.
- **While a page loads, the account's place is empty**: a theme switch there would turn into the
  account. A page that failed has no account to show, and offers the switch.

### 2026-12-01: the breadcrumbs and the phone's menu

Slice 16, second part, builds the trail (N-02) and the bar and menu below lg (N-03).

- **The trail is one line.** Its current page sits on the brand's tint; what is too long is cut with
  «…», never wrapped, and its root, a section's name, is always whole.
- **Below lg the bar holds one thing** besides the logo and the menu: the way back, with the parent's
  name, or the page's title when there is nothing to go back to. A tablet has the phone's bar. This
  reverses «Below lg nothing changes»: the organization leaves the bar, which it broke in two lines.
- **A section's own page needs no trail to be titled**: without one the bar takes the section's name,
  so Inicio, and a section that failed, say where one is. A project or a scenario that loads or
  fails leaves the bar empty, as it did.
- **The editor and the revision page show their way back there**: to the project, and to the scenario.
- **The menu** has the sections on top and, at its foot, the organization, the theme and the account.
  Theme and language stay segmented controls: it is a dialog, where they are valid, not a menu.
- **Switching the organization closes it**: on the organization's own page the switch leads to the
  same one, and the panel would stay over it.

### 2026-12-02: the standalone page

Slice 16, third part, builds the standalone page (P-06) and moves the pages outside the app onto it.

- **One frame for every page outside the app:** the logo, which leads home, one card and a quiet line
  below, centred on the subtle surface. Sign-in, the invitation with its loading and its error, and
  every page not found use it.
- **The sign-in page** keeps what Squadio keeps in its card. Its line below offers the demo only while
  sign-up is open, to someone signed out; while it is off, the card offers the demo itself.
- **The invitation leaves the app's frame:** the line below says which account accepting adds
  («Has entrado como {email}.»). Its error stands alone too; every other page's error keeps the
  app's frame.
- **A page not found keeps its drawing**, at the wide dialog's column (45 rem), so the drawing sits
  beside the words. The header it kept alone is gone.
- **The design system draws the real piece**, inline: a box in place of the page's `main`, with the
  card's title at the level its place needs.

### 2026-12-02: Inicio's cards, what to decide and the first steps

Slice 17, first part, redraws Inicio (I-01, I-02, D-08).

- **Cards with a head.** Every card's head is 3.5 rem high, its title at the start and its action at
  the end, and its rows run to the card's edges. Without rate access the money column does not
  exist.
- **Today's load** is in blues, never red: past 100% the bar is full in the brand's solid, and so is
  its figure.
- **What to decide** says what is expected with its verb: compare a project's scenarios, open a
  project with one or none, review an alternative. With rate access each item says what is at
  stake: a project's margin or the range of its scenarios', an alternative's margin and how much
  more or less it is than the chosen one's (docs/domain.md, amended today).
- **First steps** are a card whose head counts them; only the next step carries its action, on the
  subtle surface. The design system's drawing has a fifth step, «Crea tu organización», always done;
  the app keeps the domain's four.

### 2026-12-02: the lists' rows, a project's scenarios, its categories and its activity

Slice 17, second part, redraws the lists and the project page (I-03, I-04, I-06, I-07). I-05,
comparing, is the third part; I-08, the decision box that says where an alternative or a revision
stands, goes with the decision pieces (D-03, D-06, D-07), whose pages it lives on.

- **One grid per list row:** its icon, its name and detail, its state, its figure at the end; narrow,
  the last two go below. A project's state is the scenario that speaks for it with its chip:
  «Elegido», «Borrador» or «Alternativa» for the only one, or how many there are with «Sin elegir».
  Without rate access the figure's column does not exist.
- **A person's occupancy is in blues,** as Inicio's load: past 100% its bar is full in the brand's
  solid, and so is its figure. It is no longer amber: being over 100% is not a warning, and the tab
  that lists those people already names it.
- **A project's scenarios are rows, not a card with branches.** This reverses the project page's
  card for the scenario that speaks for the project: every scenario is a row of one grid, with its
  tick, state, team, hours, margin, «Duplicar» and «Abrir». The chosen one goes first with the
  brand's edge and «Elegido · rev. N»; each alternative hangs, by an elbow, under the scenario whose
  revision it came from, and says only that revision's number. One whose revision was deleted
  stands alone and says so (docs/domain.md, amended today). With none chosen and two or more, a
  line says how many wait to be compared.
- **Categories fold under a card's head,** which counts what needs attention. A pending category
  says what it misses in one cell, never a 0, and offers «Completar»; the others «Editar». Adding
  and importing sit at the foot.
- **The activity is a card with a head,** its timeline in the body.

### 2026-12-02: comparing

Slice 17, third part, redraws comparing (I-05, drawn as s-01) and closes the slice.

- **One table, not one per section.** Each scenario's head says whether it is the baseline or
  against which one it reads, its name, chips and team, and, with rate access, the figure that
  leads (the effective rate with a fixed price, net margin with its % in T&M), its difference read
  as «mejor» or «peor», the other figure and the margin status. Below, the lines go in groups:
  result, staff cost by category, hours, open roles by category, people. The line names stay fixed
  while a narrow window scrolls the table sideways.
- **Only what changes, by default.** A switch, «Solo lo que cambia» or «Todo», folds the lines
  whose differences are all 0, and says how many it folds; a group with nothing left folds with
  them. The page renders every line; the switch only hides them, so folding hides no figure from
  someone who may see it (docs/domain.md, «What it shows first», amended today). This reverses
  v0.4's «a difference of 0 is shown, not hidden»: it still is, one switch away.
- **Better or worse is said, not only coloured.** The leading figure's difference carries a word
  and an arrow next to the green or red; with a figure missing, the head says which one and gives
  no difference.
- **«Abrir», not «Elegir».** The drawing offers choosing from each column. Choosing goes with the
  decision pieces (D-03, D-06, D-07), which confirm it, so for now each column opens its scenario.
- **Without rate access** only hours and people remain, and the heads have no figure.

### 2026-12-02: choosing and unchoosing

Slice 18, second part, draws choosing (D-03) and unchoosing (D-04) for a scenario and a revision,
with pieces both share in `src/components/decisions`.

- **The two face to face, before anything else.** Confirming a choice shows the revision that
  leaves and the one that enters, each with its net margin, amount and % never apart, and its
  status (docs/domain.md, «The two face to face»). A scenario enters with the result its page
  shows. The project's first choice shows only the one that enters. If the side that leaves cannot
  be read, the dialog says so on that side and still chooses: it informs, it does not block.
- **Only what changed stays open.** Choosing a revision lists the areas where something changed,
  each with what did; the others fold into one line, «N sin cambios», that opens to name them.
  This replaces the merge box's full list of areas, each with its own «sin cambios».
- **One confirmation.** A question, one line on what it means, what it swaps, and the verb. A
  refusal is an alert inside, with a title, and the dialog stays open; while the decision is on its
  way, nothing closes it. The dialog is the standard width, 560 px, since two sides do not fit in a
  confirmation's 440.
- **Unchoosing is not red.** It says in rows what stays and what changes: the revision stays, the
  team can be edited again with today's costs, and its people stop counting as busy here.
- **The focus, for now,** goes back to the button or to the chosen label, as before: the decision
  box (D-02) reaches the screens in the next part, and the focus will go to it then.

### 2026-12-03: the decision box on the cards

Slice 18, third part, puts the decision box (D-02) on the scenario's and the revision's cards, and
draws I-08, the box that says where an alternative or a revision stands.

- **The box says the state, not a chip.** On both cards it sits between the name and the tabs, and
  replaces the state chip and the lines that said where a revision or an alternative stands. The
  state is derived from the page's data, never stored.
- **A scenario's state,** the first that holds: chosen; a team of no one, a draft; a category of
  the team without a rate, which cannot be chosen yet; an alternative, which says who proposed it
  and from which revision; a margin under target, a loss or a figure still missing, which can be
  chosen with warnings; otherwise ready to choose. Without rate access the states that read money
  do not exist: any other scenario is a draft, whose box says that choosing needs rate access.
- **The choice lives in the box.** «Elegir escenario», «Quitar la elección» and «Elegir esta
  revisión» move from the bar to the box, which also links to the revision a read-only one is
  behind. The bar's status opens the panel and takes the focus to the box. «Proponer alternativa»
  stays in the bar for now, with its refusal, and comparing an alternative waits for the next
  part, which chooses from the comparison.
- **The focus goes to the box** once the page shows a choice made or undone, or to the bar's name
  while the panel is hidden. This ends the interim rule of the second part.

### 2026-12-03: choosing from the comparison

Slice 18, fourth part, closes the slice: comparing (I-05) chooses, and an alternative's box (I-08)
compares.

- **«Elegir» on each column, beside «Abrir».** This reverses «Abrir, not Elegir» of 2026-12-02: the
  decision pieces exist now. A column that is not chosen offers «Elegir», with rate access and to
  whoever may choose; the chosen one only opens. Unlike the drawing, «Abrir» stays next to it, so
  a column that can be chosen still opens its scenario.
- **The same confirmation.** «Elegir» is confirmed with D-03 as on the scenario's page: the
  project's chosen revision, which leaves, face to face with the column's result, which enters,
  and what choosing does (docs/domain.md, «Choosing from the comparison»). A column with a category
  without a rate says why, with no verb; a team of no one cannot be chosen. A refusal is said
  inside, and the dialog stays open.
- **No store, the same Server Actions.** The comparison has no editor: each column carries the
  version and the result its page would show, and the scenario page's actions preview and choose,
  checking rate access and the role again.
- **The focus goes to the column's head** once the page shows it chosen, now as the baseline, and a
  status says so; also on a visitor's copy, which their first choice moves the comparison to.
- **«Comparar» in an alternative's box,** before «Elegir escenario», opens the comparison with the
  scenario whose revision it came from, as the baseline unless the alternative is chosen. Comparing
  reads hours and people without rate access, so the box offers it then too; it goes once the
  alternative is chosen or its revision is deleted.

### 2026-12-03: the revision history

Slice 19, second part, draws the revision history (D-07) on the scenario's card and on each
revision's page.

- **Figures under each revision, with rate access.** Each revision's stored net margin, amount and %
  never apart, and its difference from the revision before, signed, in the good or bad colour, in a
  bordered box under the line that says who made it and when; the chosen one's box has the brand's
  border (docs/domain.md, «A scenario's revisions, side by side»). Unlike the drawing, the
  revision's name and its chips stay in that line, where the timeline already had them, and there is
  no status chip: the chosen one is marked, and a revision's page judges its margin.
- **«Elegir» only on a revision's page.** Each other revision not chosen offers it, confirmed with
  D-03; the page's own revision is offered it in its decision box. The scenario's card does not: the
  editor's choice lives in its store, beside the team being edited, so each revision there leads to
  its page, where it is chosen. Once chosen, the focus goes to that revision's figures, and a status
  says so.
- **No history yet** is a decision box in the editor with «Guardar revisión», where it can be saved;
  elsewhere, and without rate access, the plain empty line stays.
- **Without rate access** the history is open data only: no figures and no choice.

### 2026-12-06: saving a revision asks first

Slice 19, third part, draws «Guardar revisión» (D-05) in the editor's bar and in the empty
history's box.

- **It reads before it asks.** The button first reads, on the server and writing nothing, the
  latest revision and whether the scenario as saved holds the same, by the comparison the save
  makes (docs/domain.md, "When one is made"). The page alone could not tell: a rate may change
  elsewhere. While it reads, the button says «Comprobando cambios…».
- **Nothing changed** and no edit waiting: «Sin cambios desde la revisión N» floats under the
  button, as a saved revision's note does, and no dialog opens. A save that finds nothing changed
  after all says the same.
- **Otherwise a D-03 dialog** shows «Última», the latest revision with its stored net margin,
  beside «Ahora», the one it would make with the page's; the first revision has only «Ahora». The
  sides are the choice's, with these labels instead of who leaves and who enters.
- **Refusals:** one to save is said in the dialog, which stays open, as a choice's is; one to read
  floats under the button until it is dismissed, as before.
- **Differences use the typographic minus** «−», in the history, the inbox and the comparison, as
  the design system writes them; Intl writes a hyphen.

### 2026-12-06: proposing an alternative asks first

Slice 19, fourth part, draws «Proponer alternativa» (D-06) on a revision's page.

- **It asks first.** The bar's button opens a D-03 dialog: «Proponer una alternativa», what it
  makes («Crea un borrador con el equipo y los costes de esta revisión, que no cambia.»), and the
  revision it starts from beside the draft it makes, with the «Alternativa» chip.
- **The draft's name is read on the server**, as the write gives it: the revision's scenario name,
  numbered past the names its project has. The write names it again under the project's lock, so a
  scenario made in between moves the number on.
- **Where it will be:** only the alternatives of the revision its project's chosen scenario points
  at wait under «Por decidir» (docs/domain.md, "Waiting alternative"), so the dialog says it will
  be there while that revision is the chosen one, or that it will not be there.
- **Refusals** are said in the dialog, which stays open, as a choice's are; nothing closes it while
  the proposal is on its way, and it stays busy until the alternative's editor opens.

### 2026-12-06: the owner's decisions on members ask first

Slice 20, first part, draws changing a role and removing a member or an invitation (D-09, D-10)
and inviting (A-06) on the members page.

- **A role change is confirmed** in a D-03 dialog that says what the person gains, loses and keeps
  («Gana», «Pierde», «Conserva»), in the rows of D-04: a member made a viewer loses the money and
  editing and keeps reading; a viewer made a member gains both. It no longer acts on one click.
- **Removing and revoking** start from a neutral, outlined button; the red comes only with the
  confirmation, an alert dialog that starts on Cancel. Removing says what the person loses and
  keeps; revoking says the link stops working.
- **Refusals** are said in the dialog, which stays open, as a choice's are.
- **Inviting** is a dialog opened from the pending invitations: the email and the role as two
  option cards. Once the invitation exists the same dialog gives its link to copy; an invitation
  already pending for the email is shown, and focused, in the list.

### 2026-12-07: deleting the organization says what it takes

Slice 20, second part, draws deleting the organization (D-11) on its page.

- **The window names the organization** («¿Borrar Consultora Norte?») and says it cannot be undone.
  It is D-10's alert dialog: the verb in red, no close on a click outside.
- **It counts what goes** in D-04's rows, «Se borra»: the projects and scenarios with their
  revisions, the people and categories with their costs, and the access of the other members. A
  row the organization has nothing for is left out; an empty one says so. «Conserva» says the
  account and its other organizations stay. The counts are structure, read in the member's context
  when the page loads, with no money (ADR 0005).
- **Without counts** the window says that everything goes, without figures, and the page does not
  fail for it: the name to type is what guards the delete, not the figures.
- **The name is typed to confirm**, and the window starts on it rather than on Cancel, since typing
  there cannot delete. Enter deletes once the name is right; a refusal is said inside, which stays
  open.
- Deleting the account keeps its own window for now.

### 2026-12-07: the invitation says what the role allows

Slice 20, third part, draws the invitation's page (D-13) on the standalone page.

- **Before accepting, D-04's rows say what the role allows:** «Verás» and «Podrás» for a member
  (rates, costs and margins; editing teams, projects and people), «Verás» and «No podrás» for a
  viewer (projects, scenarios and teams without rates or costs; editing them). They replace the
  line that said it in a sentence. The expiry stays under «Aceptar la invitación», which takes the
  card's width on a phone as on a computer.
- **Once it cannot be accepted, a decision box says why** and replaces the rows and the button:
  used, revoked or expired in the attention tone, with «Pide una nueva a {quien invita}.» and «Ir al
  inicio», since the invited account may have no organization yet; an email the provider has not
  verified, with how to verify it and the same way out. A refusal heard on accepting takes the same box,
  and the focus moves to it. A request that never answers keeps the form, its button and the focus,
  and says so above the button.
- **A member is told so in the chosen tone,** «Ya eres miembro» and «Ya estás en {organización}.»,
  whatever the invitation's state (ADR 0015, 2026-12-07). «Abrir {organización}» makes it the
  session's active organization, as the switcher does, and goes to its page; a failure is said in
  the box.
- **Signed out, or as another account,** the page is still the page not found (ADR 0015).
- **The design system draws the real page,** inline, open, expired and for a member; there accepting is
  refused as a member's would be, and opening fails, so it never leaves the site.

### 2026-12-07: the example team and the stopped save

Slice 20, fourth part, draws the example team (D-12) in the editor and what a stopped save keeps
and loses (D-14), and fixes the invitation's header and loading card.

- **The example on the left, what it creates on the right.** Each example names its size in open
  roles; each role it creates is a field named by the role and its allocation, never apart, with
  the organization's category it takes or «Dejar fuera». The tree and the table it had go: the
  editor shows the structure once it is created. The copy is the design system's («Empezar desde
  un equipo de ejemplo», «Crear n vacantes»); the line on the dates stays.
- **A stopped save says what is safe and what is lost**, in D-04's rows, after a conflict or an
  ended session: «A salvo», all saved until the last save in the page landed, or what there was
  when it opened; «Se pierde», the steps not fully saved, counted as undo counts them, so an
  example's adds are one. A conflict's window reads «Esta página ya no puede guardar» with «Recargar
  la página». A copy that is gone, the day's limit and a signed-in account on the demo keep their
  windows: nothing of theirs was saved to keep.
- **A refused invitation names the organization only:** «Invitación a {organización}», without the
  line that says who invites, which no longer holds once it cannot be accepted.
- **The invitation's loading card** has the shape of one that can be accepted: the title and who
  invites, the two rows, the button and the expiry.
- **The design system draws the real pieces:** the picker on an empty team, whose adds are taken and
  forgotten, and the window after a conflict, whose reload only closes it.

### 2026-12-07: the import's steps, columns and fixes

Slice 21 draws the import as the design system does: the upload (M-01), the steps (M-02), matching
columns (M-03) and fixing a cell (M-04), in three pull requests.

- **Three steps a file, on a rail beside it:** «Archivo», «Columnas» and «Revisar», ticked once
  done and the current one ringed. Importing is no longer a step: a file imported has every step
  ticked. From lg the rail stands beside the file, each file with its status; narrower, one line
  says the file and «paso 2 de 3» over the step. Since 2026-12-30 there is neither
  rail nor line ([ADR 0019](0019-mobile-first-and-container-queries.md)): one progress stands over
  the file at every width, with steps only on the file under way.
- **One drop box in four states,** of one height, its icon, words and button in the same place:
  empty, a file dragged over it, the file chosen and the file refused. A refusal says why and what
  to do inside the box, as an alert, with «Elegir otro»; the file chosen before it goes, so
  «Continuar» goes on with what the box shows. The button is one button whose words change, so the
  focus stays on it.
- **Columns are matched field by field:** each field of Squadio takes a column of the file or «Sin
  columna», with an example from it. A required field without one says so in its own row, as
  invalid; a column feeds one field, so taking it for another leaves the first without one. The
  file's columns no field reads are named under the fields, since they never leave the browser.
  The «Sugerido» chip goes: the column that names a field is already chosen.
- **A marked cell is fixed where it is:** it is an input from the start and stays one once right,
  so nothing swaps under the pointer. Enter keeps a fix and goes on to the next issue, Escape drops
  it, a blur keeps it. Each row is tinted with its status and its reasons sit under it as text. The
  verdict is the decision box, holding the error report and the import; the tabs by status and
  «Anterior» and «Siguiente» stay.
- **The design system draws the real pieces:** the box's four states, the progress narrow
  and wide, the column step on a people file whose category waits for a column, and the review of
  three people with weekly hours out of range, fixed in its cell.

### 2026-12-07: the tree card, in rem

The tree's cards were 240 by 120 pixels whatever the reader's font, so at a larger browser font
their text was cut (E-04).

- **The tree is laid out in rem:** a card is 15 by 8 rem and the gaps between cards are in rem
  too. The canvas multiplies by the root font size, read through a hidden probe one rem wide, so
  the cards, their edges and the zoom around a node grow with the reader's font. At the default
  16 pixels nothing moves but the card's height, from 120 to 128.
- **Four fixed rows:** role, person, category and figures, the share on the left and the effective
  hours on the right. A notice takes the share's place, in the warning tone, over-allocation
  included (it informs, as on the bench, and is never refused), and any more are
  counted, so the card never changes height. The weekly hours and the dates go to the tooltip;
  screen readers still hear every line, notices with their detail.
- **The grip sits beside the menu,** at the end of the role's row.
- **The design system draws the real card** in its nine states.

### 2026-12-07: the bench, in the tree card's shape

The bench's cards were as wide as their lane and grew with what they said: occupancy, weekly
hours, a bar, a sentence and every week of the scenario, over-allocation in red (E-05).

- **The tree card's silhouette:** 15 by 7 rem, the name with the grip, the category, and a last row
  with twelve weeks in bars and today's occupancy in words, «Hoy 80 %», or «En el equipo».
- **Twelve weeks:** from the week holding today when the scenario has it, from its first week
  before it begins, its last twelve once it is over. The bars are the button that lists every week,
  over the card, so the card keeps its size; Escape closes the list.
- **Blues only:** free in grey, busy in light blue, over 100 % in intense blue, in the bars, the
  words and the list. Occupancy informs; it is never an error, so it is never red.
- **Rows by category:** each category's cards wrap in a row under its heading.
- What has no room, the occupancy with its over-allocation, the weekly hours and the summary of the
  weeks, a screen reader still hears.
- **The design system draws the real bench** on the team member sample's people.

### 2026-12-07: dragging, and the canvas's tools

Dragging carried a small pill with a name, marked the dragged card with the brand's ring and its
target with a tint, and said nothing of what a drop would do (E-06). The view switch floated
beside the zoom buttons at offsets guessed from React Flow's panel (E-08).

- **What you carry keeps its shape:** a copy of the card, the bench's or the tree's, lifted with a
  large shadow, held where it was grabbed. Its place keeps its size, dashed and empty.
- **The destination fills, and the copy says what happens:** a node fills in the selection's
  colour, and a chip at the foot of the copy carried reads «Pasará a depender de Lucía Ferrer»: on
  the copy, since it covers the destination. Over the canvas the chip reads «Entrará en el equipo»,
  or «Pasará a la cabeza del equipo» for an assignment moved to the top. The chips are for the eye;
  the drop's announcement is what a screen reader hears. No card's tooltip opens during a drag.
- **Not possible is dashed and muted:** while a drag goes on, the nodes it cannot go to say so.
- **One column of tools:** from lg the view switch comes first at the top end of the tree, and the
  zoom lines up below it. The zoom stays in the canvas, after the team, so Tab still goes from the
  switch to the team, then to the zoom. The table has no zoom.
- **The design system draws the real looks** of the drag.

### 2026-12-07: the bar, in one order

_Amended on 2026-12-19 (ADR 0019): «Duplicar» and «Guardar revisión» are in the bar's ⋯ menu._

The bar named the scenario alone and gathered the save state with the actions at its end; a save
that failed said so in muted text (E-01).

- **Always in this order:** the scenario, its saving, then the actions. The scenario's name comes
  with its state's chip: draft, alternative or chosen. The save state takes the room left, so the
  actions keep to the end: undo, redo, the decision's status, «Duplicar», «Guardar revisión» and
  the panel's toggle.
- **A failed save is a problem:** a warning triangle and its words in the bad tone, with
  «Reintentar». Saving and saved stay quiet, and nothing shows before the first change.
- **«Añadir al equipo» stays in the bench's row** (E-05): one place for it, not two.
- **The design system draws the real bar** with the app's own chip, save words and actions.

### 2026-12-07: the result, and the scenario's card

The result opened with a completeness line, a margin whose % could wrap under its amount, a target
said twice and a pending card in a dashed warning box; the key figures sat in a grey band (E-03).
The card's «Historial» tab counted nothing (E-02).

- **One figure, its status and a bar:** the net margin and its % on one line, the status chip
  under it, and the bar against the target at the foot. The legend says the cost and the target;
  the figure already says the margin. The card keeps its height, whatever it says.
- **Pending in the figure's place:** «Pendiente», a chip counting the lines determined, and in the
  bar's place what is missing, with «Completar en el proyecto», which leads a member who edits to
  the project's costs. The completeness line goes: the chip says it.
- **Key figures in bordered cells:** side by side where the three fit, one under the other in the
  narrow panel, each on one line.
- **The profit and loss folds** under «Cuenta de resultados», open at first, with today's lines and
  folds, and closes on a shaded net margin.
- **«Historial» counts the revisions**, as a pull request's tabs count theirs.
- **The design system draws the real result and card** on synthetic figures.

### 2026-12-07: the team's notices, in one list

_Amended on 2026-12-21 (ADR 0019): from two notices on, the list folds into one line, «3 avisos»,
with the icon and the colour of the most severe, and in words when it blocks the choice; it opens
the list below. One notice alone stays in
full, since folding it would hide it to save nothing._

What the team should know was scattered: the locked team and the uncovered period were caption
lines in the views' bar, the money warnings were dashed cards in the rail, and over-allocation and
dates out of the period showed only on the cards. None offered a way to fix it (E-09).

- **One list over the team:** one bordered row per notice, under the bar and over the view, with
  an icon, what happens and its remedy. It comes first in the bar, so Tab goes from the notices to
  the view switch, then into the team.
- **Ordered by severity:** red blocks (a missing cost: the scenario cannot be chosen), amber warns
  (the price or the period missing, the budget cap exceeded, over-allocation, dates out of the
  period, the period left uncovered), grey informs (the team is locked).
- **Each with its remedy:** «Completar» leads a member who edits to the project, to its costs for
  a missing cost; «Ver» selects and focuses the first assignment concerned, in either view;
  «Quitar la elección» unchooses from the locked notice, as the decision box does. A viewer, or a
  visitor, gets the notice without the remedy. The budget cap has none: it is the price to review.
- **The rail keeps the result:** in the editor the money warnings move to the list, and the result
  only says «Pendiente» and how to complete it. A revision's page has no list, so its rail keeps
  them.
- **The design system draws the real list** on synthetic notices.

### 2026-12-07: the team table, four columns

The table view listed nine columns, wider than its area at 1280 px with the bench, and scrolled
sideways on a phone (E-07).

- **Four columns:** «Equipo» (the role; who fills it, or «Vacante», and the category; the row's
  flags under them, one per line), «Dedicación», «Fechas» and «Horas efectivas». «Depende de»,
  the category's own column, weekly and nominal hours go: the indent and the row's level say whom
  it reports to, «Editar…» and the tree's card keep the hours.
- **The row's menu has a button:** where the team can be edited, a last column holds a «…» for the
  pointer, out of the tab order; Enter on the row or a cell and a right click open the same menu.
- **The footer counts the team:** «3 personas y 1 vacante», each person once, and totals the
  effective hours.
- **A card per row where it has no room:** below 42 rem of its own width (a container query), each
  row lays out as a card: who fills the role on its own line, the allocation, dates and hours
  wrapped under it, the «…» at its end. The header row is hidden from the eye, not from a screen
  reader, so the hours carry their unit. Nothing scrolls sideways.
- **Same keys at every width:** the same treegrid and DOM in both layouts; the chevron and the
  «…» take 2.75 rem on a coarse pointer.
- **The design system draws the real table** on a synthetic team.

### 2026-12-26: Inicio opens with figures

This ADR took four KPI cards off Inicio because they said little. The owner approved four figures in
their place, for a phone first and then at every width ([ADR 0019](0019-mobile-first-and-container-queries.md)).

- **Each says what waits or what is wrong, and leads there:** what to decide, what to fix with the
  warnings, the projects under target and the highest occupancy today (docs/domain.md, "Inicio at a
  glance"). None adds margins or averages occupancy.
- **Amber only where something is wrong:** something to fix, or a project under target. Occupancy is
  in blues, as in its card.
- **Without rate access** the two about money give way to the chosen projects and the active people.
- **The counts leave the line under the title,** and «Ver proyectos» goes: the menu and «Ver todos»
  lead there.
- **An item's state leads on a phone:** the margin's status, or «Pendiente», is a chip as wide as its
  words over the item's title. With room it stays at the row's end, under what is at stake.

### 2026-12-27: what needs the reader, in groups

- **«Te necesita» stacks its groups** at every width, each under a grey line with its name and count,
  in place of tabs: on a phone they were tabs inside a tab, and on a desk two of the three were out
  of sight. The card is taller for it. An empty group is left out, except «Por decidir», which says
  that nothing is left.
- **The figure to fix leads to its group:** the corrections, or the warnings when there are none.
- **On a phone what is at stake and the item's verb share a line,** the verb at its end.

### 2026-12-28: Inicio's tabs at every width

Stacked, the groups filled a desk's first screen and pushed the projects off it. The owner chose the
phone's tabs for every width: «Te necesita», «Proyectos» and «Ocupación», under the figures
([ADR 0019](0019-mobile-first-and-container-queries.md)).

- **This reverses the cards side by side** of 2026-12-02. Each section is still a card, but its tab
  names it, so its title is only heard; the head stays only for an action, such as «Ver todos».
- **A figure always opens its tab,** and the one to fix goes to its group inside it.
- **«Ocupación» is at most 42 rem wide,** so its bars stay short enough to compare.
