import { describe, expect, it } from "vitest";

import { digestOf } from "./digest";

describe("digestOf", () => {
  it("reads the server's reference from an error", () => {
    expect(digestOf(Object.assign(new Error("down"), { digest: "123" }))).toBe("123");
  });

  it.each([
    ["an error of the browser", new Error("down")],
    ["an empty digest", Object.assign(new Error("down"), { digest: "" })],
    ["a digest that is no text", Object.assign(new Error("down"), { digest: 123 })],
    ["what is not an error", { digest: "123" }],
    ["nothing", null],
  ])("has none for %s", (_, error) => {
    expect(digestOf(error)).toBeNull();
  });
});
