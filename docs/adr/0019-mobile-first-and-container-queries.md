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
  The editor keeps its own frame and trail until its bar is rebuilt.
