import { describe, expect, it } from "vitest";

import { landingScenes } from "./scenes";
import { RENDERED, plateSrc, shownBy } from "./visuals";

// The landing's film and plates are pictures of the product, their figures baked into pixels
// (ADR 0018). They were rendered from the engine; this keeps them true: when a figure the engine
// gives changes, this fails until the pictures are rendered again and RENDERED is updated.

describe("the landing's pictures", () => {
  const scenes = landingScenes();

  it("show the figures the engine gives the demo's Plan A and its scenes today", () => {
    expect(shownBy(scenes)).toEqual(RENDERED);
  });

  it("start the hero film on Plan C, below target, and end it on Plan A, on target", () => {
    expect(RENDERED.hero.from).toEqual(RENDERED.compare.planC);
    expect(RENDERED.hero.from.status).toBe("amber");
    expect(RENDERED.hero).toMatchObject({
      revenue: 20_000_000,
      margin: 6_335_605,
      marginBasisPoints: 3168,
      status: "green",
    });
  });

  it("mark the plan with the larger margin as chosen", () => {
    const { planA, planB, planC, chosen } = RENDERED.compare;
    const best = (["planA", "planB", "planC"] as const).reduce((a, b) =>
      ({ planA, planB, planC })[b].margin > { planA, planB, planC }[a].margin ? b : a,
    );
    expect(chosen).toBe(best);
  });

  it("show each seat's hours, and no money, to whoever has no rate access", () => {
    expect(RENDERED.share).toEqual({ hours: [397, 793, 793, 397] });
  });

  it("serve each plate in the page's language, under a versioned name", () => {
    expect(plateSrc("compare", "es")).toBe("/landing/compare-v1.es.png");
    expect(plateSrc("dates", "en")).toBe("/landing/dates-v1.en.png");
  });
});
