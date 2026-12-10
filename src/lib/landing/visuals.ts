import type { LandingScenes, SceneFigures } from "./scenes";

// The landing's pictures of the product (ADR 0018): the hero film «Cifras vivas» and a plate per
// feature. Their figures are pixels, so they were rendered from the engine's figures for the demo's
// Plan A and its scenes, and RENDERED records them. A test compares it with the engine: when a
// figure changes, the pictures are rendered again before RENDERED changes.

/** What a picture shows of a result: the margin, its status and the lines behind it. */
type Shown = Pick<
  SceneFigures,
  "revenue" | "staff" | "cloud" | "overhead" | "buffer" | "margin" | "marginBasisPoints" | "status"
> & { rate: number | null };

type Margin = Pick<SceneFigures, "margin" | "marginBasisPoints" | "status">;

export type Rendered = {
  /** The film: Plan C loses its extra junior and becomes Plan A, whose breakdown it ends on. */
  hero: Shown & { from: Margin };
  /** A person from the bench covers the open DevOps role: costs go by category, so Plan A holds. */
  squad: Margin & { rate: number | null };
  /** Plan A, Plan B (a junior for the frontend) and Plan C (Plan A plus a junior), one chosen. */
  compare: { planA: Margin; planB: Margin; planC: Margin; chosen: "planA" | "planB" | "planC" };
  /** One week later at the same price: the margin before, after, and the cost it adds. */
  dates: { end: string; later: string; from: number; to: Margin; addedCost: number };
  /** The team without rate access: each seat's hours, no money. */
  share: { hours: number[] };
};

/** The figures the pictures in public/landing and public/film were rendered with. */
export const RENDERED: Rendered = {
  hero: {
    revenue: 20_000_000,
    staff: 10_283_052,
    cloud: 596_667,
    overhead: 1_542_458,
    buffer: 1_242_218,
    margin: 6_335_605,
    marginBasisPoints: 3168,
    status: "green",
    rate: 8404,
    from: { margin: 3_851_374, marginBasisPoints: 1926, status: "amber" },
  },
  squad: { margin: 6_335_605, marginBasisPoints: 3168, status: "green", rate: 8404 },
  compare: {
    planA: { margin: 6_335_605, marginBasisPoints: 3168, status: "green" },
    planB: { margin: 7_607_828, marginBasisPoints: 3804, status: "green" },
    planC: { margin: 3_851_374, marginBasisPoints: 1926, status: "amber" },
    chosen: "planB",
  },
  dates: {
    end: "2027-09-29",
    later: "2027-10-06",
    from: 3168,
    to: { margin: 5_810_340, marginBasisPoints: 2905, status: "green" },
    addedCost: 525_265,
  },
  share: { hours: [397, 793, 793, 397] },
};

const margin = ({ margin, marginBasisPoints, status }: SceneFigures): Margin => ({
  margin,
  marginBasisPoints,
  status,
});

/** What the pictures would show if they were rendered from these scenes. */
export function shownBy(scenes: LandingScenes): Rendered {
  const { planA, planB, withJunior, week } = scenes;
  const plans = { planA, planB, planC: withJunior };
  const chosen = (Object.keys(plans) as (keyof typeof plans)[]).reduce((a, b) =>
    plans[b].margin > plans[a].margin ? b : a,
  );
  return {
    hero: {
      revenue: planA.revenue,
      staff: planA.staff,
      cloud: planA.cloud,
      overhead: planA.overhead,
      buffer: planA.buffer,
      margin: planA.margin,
      marginBasisPoints: planA.marginBasisPoints,
      status: planA.status,
      rate: planA.rate,
      from: margin(withJunior),
    },
    squad: { ...margin(planA), rate: planA.rate },
    compare: {
      planA: margin(planA),
      planB: margin(planB),
      planC: margin(withJunior),
      chosen,
    },
    dates: {
      end: week.end,
      later: week.later,
      from: planA.marginBasisPoints,
      to: margin(week.figures),
      addedCost: week.figures.total - planA.total,
    },
    share: { hours: scenes.byCategory.map(({ hours }) => Math.round(hours)) },
  };
}

/** The feature plates, in the page's order. */
export const PLATE_NAMES = ["squad", "compare", "dates", "share"] as const;
export type PlateName = (typeof PLATE_NAMES)[number];

/** A plate's file in public/landing, in the page's language; its name changes with each render. */
export const plateSrc = (name: PlateName, locale: string) =>
  `/landing/${name}-v1.${locale === "en" ? "en" : "es"}.png`;

/** The plates' size in pixels, 16:9. */
export const PLATE = { width: 3200, height: 1800 } as const;
