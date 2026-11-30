import { describe, expect, it } from "vitest";

import { cn } from "./utils";

describe("cn", () => {
  it("joins class names and drops falsy values", () => {
    expect(cn("a", false, undefined, "b")).toBe("a b");
  });

  it("lets a later Tailwind class override a conflicting earlier one", () => {
    expect(cn("px-2 text-sm", "px-4")).toBe("text-sm px-4");
  });

  it("takes a size and a colour apart, though both start with text-", () => {
    expect(cn("text-small text-muted-foreground")).toBe("text-small text-muted-foreground");
    expect(cn("text-body text-foreground", "text-status-bad-text")).toBe(
      "text-body text-status-bad-text",
    );
    expect(cn("text-body text-foreground", "text-caption")).toBe("text-foreground text-caption");
  });
});
