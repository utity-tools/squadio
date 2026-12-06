import { describe, expect, it } from "vitest";

import { typographicMinus } from "./typographic-minus";

describe("typographicMinus", () => {
  it.each([
    ["-22.175 €", "−22.175 €"],
    ["-€22,175", "−€22,175"],
    ["-406,25", "−406,25"],
  ])("writes %j's sign as the typographic minus", (text, written) => {
    expect(typographicMinus(text)).toBe(written);
  });

  it.each(["+1.200 €", "0 €", "1.200 €"])("leaves %j as it is", (text) => {
    expect(typographicMinus(text)).toBe(text);
  });
});
