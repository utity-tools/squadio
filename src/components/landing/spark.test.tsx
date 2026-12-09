import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ScrollWords } from "./spark";

// The statement lights word by word as the page scrolls (ADR 0018). Its words are real text, and
// the spark over them is generated content, so the sentence is there once.

const SENTENCE = "Construido para validar equipo y alcance antes de firmar el proyecto.";

// Motion on: no reduced-motion preference matches.
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    })),
  );
});

describe("ScrollWords", () => {
  it("gives each word once, with its spark hidden and drawn from an attribute", () => {
    const { container } = render(<ScrollWords text={SENTENCE} />);

    expect(container.textContent).toBe(SENTENCE);
    const overlays = container.querySelectorAll("[data-word]");
    expect(overlays).toHaveLength(SENTENCE.split(" ").length);
    for (const overlay of overlays) {
      expect(overlay).toHaveAttribute("aria-hidden", "true");
      expect(overlay).toBeEmptyDOMElement();
    }
  });
});
