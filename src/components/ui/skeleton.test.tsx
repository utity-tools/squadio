import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Skeleton, SkeletonPanel } from "./skeleton";

// S-03: the outline of what is coming, in its place. Decoration: the page says "loading" in words.

describe("Skeleton", () => {
  it("breathes only for who has not asked for less motion", () => {
    const { container } = render(<Skeleton className="h-4 w-20" />);

    expect(container.firstElementChild).toHaveClass("bg-muted", "motion-safe:animate-pulse", "h-4");
    expect(container.firstElementChild).not.toHaveClass("animate-pulse");
  });
});

describe("SkeletonPanel", () => {
  it("draws a panel's frame, a title and its rows, out of the accessibility tree", () => {
    const { container } = render(<SkeletonPanel rows={3} />);

    const panel = container.firstElementChild;
    expect(panel).toHaveAttribute("aria-hidden", "true");
    expect(panel).toHaveClass("border", "bg-card");
    expect(panel?.querySelectorAll("[data-slot=skeleton-row]")).toHaveLength(3);
  });
});
