import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRootFontSize } from "./use-root-font-size";

beforeEach(() => {
  // jsdom has none.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  document.documentElement.style.fontSize = "";
  vi.unstubAllGlobals();
});

describe("useRootFontSize", () => {
  it("gives the pixels to the rem of the page's root", () => {
    document.documentElement.style.fontSize = "20px";

    const { result } = renderHook(() => useRootFontSize());

    expect(result.current).toBe(20);
  });

  it("falls back to the browser's default 16 px when the root has no size", () => {
    const { result } = renderHook(() => useRootFontSize());

    expect(result.current).toBe(16);
  });

  it("follows the reader's font when it changes", () => {
    let resized = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { result } = renderHook(() => useRootFontSize());

    document.documentElement.style.fontSize = "24px";
    act(() => resized());

    expect(result.current).toBe(24);
  });
});
