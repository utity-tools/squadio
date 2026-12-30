import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Meter } from "./meter";

function draw(percent: number) {
  const { container } = render(<Meter percent={percent} />);
  return {
    track: container.firstElementChild!,
    fill: container.querySelector<HTMLElement>("[data-slot=occupancy-bar]")!,
  };
}

describe("Meter", () => {
  it("fills as much as its percent", () => {
    expect(draw(45).fill).toHaveStyle({ width: "45%" });
    expect(draw(0).fill).toHaveStyle({ width: "0%" });
  });

  it("stops at full past 100, and says so to the eye", () => {
    const { fill } = draw(130);
    expect(fill).toHaveStyle({ width: "100%" });
    expect(fill).toHaveAttribute("data-over");
    expect(draw(100).fill).not.toHaveAttribute("data-over");
  });

  it("is only for the eye: the figure beside it says the same", () => {
    expect(draw(45).track).toHaveAttribute("aria-hidden", "true");
  });
});
