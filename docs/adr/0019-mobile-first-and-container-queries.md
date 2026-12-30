# 0019. Mobile first and container queries

- **Status:** accepted
- **Date:** 2026-12-10
- **Amends:** [ADR 0017](0017-visual-identity-v07.md)

## Context

Squadio was built for a desk first, and phones were fitted afterwards. On 2026-12-10 the code had
34 places that showed one piece and hid another by the screen's width (`hidden md:block` and its
kin), 365 breakpoints tied to the screen and 95 container queries. The trail, for one, was drawn
twice: in the top bar below `lg` and above the page from `lg`, each copy hidden at the other's
width.

The same day the owner approved phone mockups for the scenario, Home and the comparison, drawn in a
local lab branch that was never pushed (`lab/scenario-phone`). The lab reached its screens with
shortcuts: selectors that hide another component's pieces, headers and menus built by hand for the
phone, a hidden button clicked from elsewhere. The owner asked for the screens to be built as they
should have been from the start, mobile first, with none of those shortcuts.

## Decision

Every screen is designed for a phone first and grows with the room it has. Six rules:

1. **One component per thing, laid out by its own width.** A component reads the width it is given
   with `@container` (Tailwind's `@container`, `@sm:` and kin), not the screen's, and not its
   texts'. There is never a desktop tree and a phone tree of the same thing.
2. **Mobile-first base styles.** The unprefixed classes are the phone's; wider widths only add or
   change (`@lg:flex-row`), they do not undo a desktop default (`max-*:`).
3. **No hiding to fit, no duplicates.** A piece is never hidden at one width so that a copy can show
   at another. Only what also folds on a desk folds on a phone, behind the same control.
4. **One action, one component.** An action has one trigger, whatever the width: secondary actions
   go in the app's ⋯ menu (`DropdownMenu`), and a control that another needs to open is opened
   through its props (`open`), never by clicking a hidden trigger.
5. **One page bar.** A page names itself in one bar, `PageBar`: the way back, the title with an
   optional subtitle, and the page's actions. With room it shows the whole trail; without, the trail
   narrows to «‹» back to the parent, whose page leads to the rest.
6. **Touch by pointer, sizes in rem.** Touch sizes come from the pointer (`pointer-coarse:`, 44 px
   targets), not from the width. Layout is in rem, a figure and its unit never wrap, and no text is
   under 12 px.

The screen's breakpoints stay for the frame alone: the app shell, which trades its sidebar for the
☰ menu below `lg`, and the landing's header. Those are pages, not components, and the window is
their container.

**How it is checked.** Playwright runs a second project, `phone`: 375 × 812 with touch, so the
browser reports a coarse pointer. It runs the specs tagged `@phone`, with axe, which the desktop
project runs too, and those tagged `@phone-only`, which it runs alone. The desktop project runs
every other spec. A pull request that changes how a page fits a phone tags its specs. CI's three
shards split both projects.

**What does not come over from the lab:** selectors that hide another component's pieces, the
hand-made phone headers and `PhoneMenu`, the hidden «Elegir» trigger, `devIndicators: false`, and
the lab's props (`grouped`, `unnamed`, `teamTab`, `foldNotices`) as they stand.

## Alternatives considered

- **Keep desktop first and fit phones with `max-*:` and `hidden`.** It is what got the code here:
  two copies of a piece drift apart, and a component's look depends on a screen it does not see.
- **Separate phone components or routes.** Twice the code for every change, and the phone falls
  behind.
- **Run every spec on both projects.** It doubles CI's E2E time for specs that only make sense on a
  desk (dragging, the canvas); tagging keeps the phone runs to what a phone does.

## Consequences

- New components and changed ones follow the six rules; reviews check them.
- The existing places that show or hide by the screen's width are cleaned up in later pull requests
  of the mobile-first plan; until then they are known debt, not a pattern to copy.
- Container queries need a container: a component that lays itself out marks its own root
  `@container`, so its place on the page does not change it.
- Specs that set a phone viewport by hand (`setViewportSize`) move to the `phone` project as their
  pages are rebuilt.

## Amendments

- **2026-12-11:** a layout is proved by a picture. Key screens are compared with screenshots at 375
  and 1280 px, light and dark, taken by `pnpm test:visual` in CI's Linux image, forced to `amd64` so
  a picture taken on a laptop matches CI's. Only screens whose dates are fixed are pictured, and what
  follows the seed's day is masked. Assertions of responsive layout classes in jsdom, which has no
  CSS, give way to them; visibility classes stay, since they decide what a screen reader hears. The
  audit that led here is in [docs/audits/2026-12-front.md](../audits/2026-12-front.md).
- **2026-12-12:** the app's pages share one frame, mounted by the layout of the `(app)` route group,
  and each names itself in `PageBar` inside it: the top bar below `lg` titles no page. The sidebar
  marks the section from the route. The layout is above every `error.tsx`, so a corner of the frame
  that reads the request and fails leaves itself out (`FrameCorner`), and the page says what failed.
  The editor keeps its own frame and trail until its bar is rebuilt (done: 2026-12-19).
- **2026-12-19:** the scenario and the revision follow the six rules, on a phone and on a desk alike.
  - **One bar.** `PageBar` names them too, one size smaller (`dense`), with the state's chip and the
    saving between the name and the actions. The editor has no app bar over it below `lg`: «‹» leads
    to the project, whose page has the ☰ menu. The card repeats neither the project nor the name,
    and names the organization at every width. This amends ADR 0017 (2026-12-01 and 2026-12-07).
  - **«Duplicar» and «Guardar revisión» are in the bar's ⋯ menu at every width** (rule 4), no longer
    icons of the bar: one click more on a desk, for one trigger per action. The menu closes when one
    is chosen, so what it is doing, its answer and its refusal show under ⋯, which takes the focus
    back. A revision's «Abrir el escenario» and «Proponer alternativa» are in its bar's ⋯ too.
  - **The card leads.** In the DOM it comes before the team, so a phone shows the terms and the
    decision first and Tab goes there first at every width. On a desk the card stays in the right
    rail. The alternative, moving it only for the eye, would have left a phone's focus out of order.
  - **The editor's own width decides** (`@container/editor`): one column, then two from `@3xl`. Undo
    and redo, the decision's status and the panel's toggle go with the second column: narrow, the
    team is read-only, the decision box is right under the bar, and there is no panel.

- **2026-12-21 (Scenario 2):** on a phone the team came under the whole card, a long scroll away,
  and its notices took most of the first screen.
  - **The team is a tab of the card** while the editor is narrow: «Resultado», «Equipo»,
    «Historial» and «Detalles», on the scenario and on a revision, opening on the result. From
    `@3xl` the team stands beside the card, always in view, and has no tab.
  - **Drawn once.** One team, which is the tab's panel when narrow and a named region when wide, so
    turning a tablet keeps its view and its selection. The card and the team are together in the
    page's `main`, as two regions, so a phone has its `main` whichever tab is open.
  - **The bench and the team's tools follow the editor's width** too, not the screen's: they dock
    from 56 rem of it (`@4xl/editor`), so an unfolded sidebar takes room from them as a narrower
    window does.
  - **Several notices fold into one line** at every width (ADR 0017, same date).

- **2026-12-26 (Inicio 1):** on a phone Inicio was one long list, with today's occupancy at its end.
  - **Its sections are tabs** while the page is narrow: «Te necesita», «Proyectos» and «Ocupación»,
    the open one in the URL. Wide, they were cards side by side until 2026-12-28, below.
  - **It opens with figures** at every width (ADR 0017, same date), which open their tab.
  - **Its title stays in sight.** The approved mockup left «Inicio» to screen readers because the
    app's bar said it; the bar titles no page since, so the page's own bar does, as everywhere.

- **2026-12-27 (Inicio 2):** «Te necesita» had tabs inside its tab. Its groups are stacked at every
  width, one component drawn once (ADR 0017, same date). The card's name is not seen but still
  heard, so the groups' headings do not skip a level.

- **2026-12-28 (Inicio's tabs everywhere):** drawing each section once was not enough. Tabs on a
  phone and cards on a desk were still two presentations, with a measured width, roles that came and
  went and a hand-over of the focus between them. On a desk the stacked inbox also pushed the
  projects off the first screen. The tabs are now Inicio's only layout (ADR 0017, same date), and
  only the figures still arrange themselves by the page's width.

- **2026-12-29 (the comparison):** while three scenarios do not fit, a picker says which one faces
  the baseline, and the other column hides. It is the one exception to rule 3, and
  [ADR 0020](0020-comparison-structure.md) says why and within what limits.

- **2026-12-30 (the import):** the import had a rail from `lg` and, below it, one line in its place,
  each hidden at the other's width. It has one progress now, over the file's own content at every
  width.
  - **Its first form kept the rail**, both files listing their steps, in a column there and in a row
    elsewhere. On a phone it took 171 px before the file's own content, so it was redrawn the same
    day.
  - **Each file is two short lines**, its state over its name: «En curso · Revisar», «Importado · 6
    categorías». Only the file under way draws its steps, as marks beside its name; their names are
    in the state and for screen readers.
  - **There is no rail.** The files stand side by side with room and one under another without, and
    the file's content has the page's whole width.
  - **The green notice over the people file is gone:** the progress says what was imported. The
    heading that takes the focus still carries it as its description.
