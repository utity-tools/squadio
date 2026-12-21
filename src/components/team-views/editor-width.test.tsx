import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EditorWidth, useLargeEditor, useWideEditor } from "./editor-width";

// ADR 0019: what the editor cannot say in CSS follows its own width too, not the window's.

const size = { width: 0 };
const observers = new Set<() => void>();

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, size.width, 0),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly tell: () => void) {}
      observe() {
        observers.add(this.tell);
      }
      disconnect() {
        observers.delete(this.tell);
      }
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.style.fontSize = "";
});

function Probe() {
  return <p>{`${useWideEditor()} ${useLargeEditor()}`}</p>;
}

const page = (
  <EditorWidth>
    <Probe />
  </EditorWidth>
);

function open(width: number) {
  size.width = width;
  render(page);
}

function resize(width: number) {
  size.width = width;
  act(() => observers.forEach((tell) => tell()));
}

describe("EditorWidth", () => {
  it.each([
    [767, "false false"],
    [767.6, "false false"],
    [768, "true false"],
    [895, "true false"],
    [896, "true true"],
  ])("at %d px says %s: beside the card, then with the bench", (width, said) => {
    open(width);
    expect(screen.getByText(said)).toBeInTheDocument();
  });

  it("follows the editor as it changes, and stays as it was while the page is hidden", () => {
    open(1000);
    resize(500);
    expect(screen.getByText("false false")).toBeInTheDocument();
    resize(800);
    expect(screen.getByText("true false")).toBeInTheDocument();
    resize(0);
    expect(screen.getByText("true false")).toBeInTheDocument();
  });

  it("counts in rem, as the reader's font does", () => {
    document.documentElement.style.fontSize = "20px";
    open(900);
    expect(screen.getByText("false false")).toBeInTheDocument();
  });

  it("is not known on the server", () => {
    expect(renderToString(page)).toContain("null false");
  });

  it("stops looking when the editor goes", () => {
    size.width = 800;
    render(page).unmount();
    expect(observers.size).toBe(0);
  });
});
