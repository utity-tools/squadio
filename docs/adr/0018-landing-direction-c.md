# 0018. The landing, direction C

- **Status:** accepted
- **Date:** 2026-12-09
- **Amends:** [ADR 0014](0014-visual-identity.md), [ADR 0017](0017-visual-identity-v07.md)

## Context

The landing at `/` still told v0.6's story in v0.6's clothes: a long page of points and steps
around a mock of the simulator. Before the v0.7 release the owner wanted a page that says less and
shows more. On 2026-12-09 the owner and Claude drew three directions in a local lab branch that was
never pushed (`lab/landing`), and the owner chose direction C: the layout, the type and the
restraint of a well-known product home page (left-aligned headings over windows of the product,
hairlines, three greys of text), filled with Squadio and lit by one gradient, the "spark". The copy
is the owner's own.

## Decision

The landing follows direction C, as one page of sections: a header, a hero with the editor on its
own surface, a strip of the stack, a statement, three figures, four features (Equipo, Escenarios,
Plazos, Permisos) each with a panel of the product, «Novedades», two principles, a closing call and
the footer.

- **Dark only.** The landing is a stage: its contrast, its floor light and its spark are drawn for a
  near-black ground. It ignores the theme preference, which still applies to the app. The page sets
  `data-theme="dark"` on its root, and `globals.css` applies the dark tokens to any element that
  carries it, so the panels that reuse the app's components and the phone menu (a portal, which
  carries it too) are dark as well. The footer has no theme switch; it has the language.
- **Inter, at 510, on the landing only.** The landing's page loads Inter as a variable font through
  `next/font`, self-hosted, for its 510 weight; `--font-landing` names it. The app keeps Geist and
  Plus Jakarta Sans (ADR 0014). Other pages load nothing more.
- **Its own tokens.** The stage's surfaces, its four greys, the spark's three stops and the
  principle card's tints are `--color-stage-*`, `--color-spark-*` and `--color-principle-*` in
  `globals.css`, in oklch; no component writes a colour. `landing-tokens.test.ts` checks that every
  text colour reads at 4.5:1 on the surfaces it sits on. The lab's third grey (`#62666d`, 3.4:1) is
  lighter here, to pass.
- **Its own type sizes.** The landing sets display sizes outside the app's seven (ADR 0017), as
  `design-scale.test.ts` already allows for it; it keeps the owner's rules: sizes in rem, nothing
  under 12 px, a figure and its unit never split.
- **The stack's marks are simple-icons'.** The strip draws Next.js, React, Postgres, Drizzle, Better
  Auth, Vercel and Neon from simple-icons 16.40.0, which is CC0-1.0; the paths are copied into
  `tech-logos.ts` with that attribution, not installed as a dependency.
- **Figures from the engine.** Every amount and percentage the panels show is Plan A of the demo,
  or a change to it a scene makes (a week later, a junior added, Plan B), costed by the engine on the
  server (`src/lib/landing/scenes.ts`). None is typed.
- **Motion with an end.** Each panel plays when it comes into view and, with reduced motion, shows
  its end state at once. The statement lights word by word as the page scrolls;
  each word is real text whose colour runs from a dim grey to white, and the spark is drawn over it
  as generated content, so copying it or reading it aloud gives each word once; axe is run once the
  page has been scrolled to the end. The access panel's tabs turn on
  their own for one round, back to the first view, only until someone touches them, and never with
  reduced motion. The landing reads the motion preference after hydrating, so the server's HTML and
  the first render match.
- **«Novedades» from releases.** The last four versions come from `src/lib/landing/changelog.ts`:
  published on the day of their GitHub release, or in progress. The release that publishes a
  version dates it there. The principles count the ADRs in `docs/adr`; a test keeps the number in
  step.

## Alternatives considered

- **Directions A and B,** drawn in the same lab with the same content: the owner chose C.
- **A light version of C:** it would need its own floor light, greys and spark, and a landing is
  seen once; the owner chose dark only.
- **Installing simple-icons:** a 4 MB package for seven paths. Copying them, with the licence, is
  enough.
- **Inter for the whole app:** the app's faces were settled in ADR 0014; the landing's face is part
  of its direction, not a change of identity.

## Consequences

- The DoD's "light and dark themes" holds for the app; the landing is checked in dark only, with axe
  on desktop and phone in both languages.
- One more web font loads, on `/` and `/en` only.
- `globals.css` gains the stage's tokens; a component that needs a new grey adds a token and its
  contrast check, not a literal.
- Copy changes go through the `Landing` messages in Spanish and English.

## Amendments

- **2026-12-10: the sign-in page over a background film.** The owner approved «Rol cubierto», a
  9.5-second film of the scenario editor: a collaborator drags Sara Molina from the bench onto the
  open DevOps role and the decision turns from «Falta cubrir 1 vacante» to «Listo para elegir». The
  sign-in page now plays it behind its card, as decoration that goes with the page and never
  competes with it, and the landing may use it later.
  - **Dark only, like the landing.** The sign-in page sets `data-theme="dark"` on its root; the
    brand's words sit in the film's empty top left, the card floats on the right in glass
    (`StandaloneCard surface="glass"`), clear of the film's gesture and decision box.
  - **Static files in `public/film`.** Next.js serves `public/` as it is, outside the locale proxy.
    Each cut gets new names (`rol-cubierto-v2.*`), so `next.config.ts` caches them for a year as
    immutable.
  - **AV1 first, H.264 second.** AV1 is 0.57 MB; the 1.7 MB H.264 fallback is kept because Safari
    plays AV1 only with a hardware decoder (Apple M3, iPhone 15 Pro and later). A browser fetches
    only the first source it can play.
  - **Once, then still.** `BackgroundFilm` plays muted and inline, without controls or loop, and
    holds on its last frame. The first frame shows while it loads and the film fades in over one
    second once it plays, so a blocked autoplay keeps the poster. A visitor who asks for reduced
    motion gets the last frame and no video. A phone (under 48 rem) gets neither film nor poster:
    the video is never in the server's HTML, and the poster's `<picture>` gives a phone a
    transparent pixel.
  - **The posters are plain images.** They must match the film's pixels at the fade-in, so they are
    not re-encoded by the image optimizer, and a `<picture>` chooses between them before any script
    runs.
- **2026-12-10: pictures of the product, rendered from the engine.** The owner approved a hero film,
  «Cifras vivas» (10 s: a collaborator removes Plan C's extra junior and the margin climbs past the
  target to Plan A's breakdown), and
  a still plate for each feature, in the same style as «Rol cubierto». They replace the animated
  panels: the hero's editor and the four feature panels.
  - **Figures still come from the engine.** A picture's figures are pixels, so they are rendered
    from `landingScenes()`: the hero and the squad plate show Plan A, the compare plate Plans A, B
    and C (Plan A plus a junior) with the larger margin chosen, the dates plate the week later, and
    the share plate each seat's hours without money. `src/lib/landing/visuals.ts` records the
    figures each picture was rendered with, and a test compares them with the engine: when one
    changes, the pictures are rendered again, under new names, before the record changes. The first
    renders, made from a design-system fixture, were discarded because their figures were not the
    demo's.
  - **The words carry the figures.** Each picture has an accessible name, through next-intl, built
    from the same figures by the page, so a screen reader and a search engine get what the pixels
    show.
  - **The hero over the film.** The film fills the hero on every screen and plays once with
    `BackgroundFilm`, which plays on phones too when a page asks (`phones`), since here it is the
    page's main picture. The heading, the lead and the news sit over its empty lower part, centred
    on a phone and low on the left on a desktop, over a shade that keeps them legible. Its first
    frame is the page's largest paint and the only picture fetched early. The live editor and the
    grey floor light under it are gone.
  - **Plates through `next/image`.** Unlike the film's posters, the plates (3200 × 1800 PNG, one per
    language) go through the image optimizer, as AVIF or WebP sized to the screen, and load lazily
    below the fold. Their names are versioned (`<plate>-v1.<locale>.png`).
  - **Motion.** The plates are still, so the rule on motion with an end now covers the statement
    and the film; the access panel's tabs go with the panels.
- **2026-12-29: a lighter film for phones.** «Cifras vivas» has a second cut in each language, 720p
  at 30 fps (`live-figures-v1-720p.*`), made from the 1080p one. It weighs 0.23 MB in AV1 and 0.83 MB
  in H.264, instead of 0.66 and 1.88, and comes first in the `<video>`, for screens under 48 rem. A
  film plays on phones when it has that cut, so `BackgroundFilm` no longer takes `phones`. A visitor
  who saves data (`navigator.connection.saveData`, which only Chromium browsers report) gets the last
  frame and no video, as with reduced motion.
