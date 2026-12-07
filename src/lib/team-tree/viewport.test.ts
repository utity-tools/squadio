// @vitest-environment node
import { describe, expect, it } from "vitest";

import { NODE_HEIGHT, NODE_WIDTH } from "@/lib/layout/compact-layout";

import { viewportShowing } from "./viewport";

const size = { width: 800, height: 600 };
/** Pixels to the rem: the layout is in rem. */
const unit = 16;

describe("viewportShowing", () => {
  it("leaves the viewport alone when the node is already in view", () => {
    expect(viewportShowing({ x: 6, y: 6 }, { x: 0, y: 0, zoom: 1 }, size, unit)).toBeNull();
  });

  it("centres a node that is out of view, keeping the zoom", () => {
    const viewport = viewportShowing({ x: 125, y: 6 }, { x: 0, y: 0, zoom: 0.5 }, size, unit);

    expect(viewport).toEqual({
      x: size.width / 2 - (125 + NODE_WIDTH / 2) * unit * 0.5,
      y: size.height / 2 - (6 + NODE_HEIGHT / 2) * unit * 0.5,
      zoom: 0.5,
    });
  });

  it("counts a node cut by the edge of the canvas as out of view", () => {
    expect(viewportShowing({ x: 44, y: 0 }, { x: 0, y: 0, zoom: 1 }, size, unit)).not.toBeNull();
    expect(viewportShowing({ x: 0, y: -1 }, { x: 0, y: 0, zoom: 1 }, size, unit)).not.toBeNull();
  });

  it("sizes the node with the reader's font: a card that fits at 16 px may not at 24 px", () => {
    const node = { x: 30, y: 0 };

    expect(viewportShowing(node, { x: 0, y: 0, zoom: 1 }, size, 16)).toBeNull();
    expect(viewportShowing(node, { x: 0, y: 0, zoom: 1 }, size, 24)).not.toBeNull();
  });
});
