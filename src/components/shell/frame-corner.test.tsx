import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/test/render";

import { FrameCorner } from "./frame-corner";
import { ShellPlacement } from "./placement";

vi.mock("next/navigation", () => import("@/test/navigation"));

// The layout's frame is above every page's `error.tsx`: what a corner cannot read must not take the
// page, or the rest of the frame, with it.

function Down(): never {
  throw new Error("database down");
}

beforeEach(() => {
  // React reports the error a boundary caught.
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("FrameCorner", () => {
  it("shows what it holds", () => {
    renderWithIntl(<FrameCorner>Consultora Norte</FrameCorner>);

    expect(screen.getByText("Consultora Norte")).toBeInTheDocument();
  });

  it("leaves itself out when it cannot be read, and keeps the page", () => {
    renderWithIntl(
      <>
        <FrameCorner>
          <Down />
        </FrameCorner>
        <main>Proyectos</main>
      </>,
    );

    expect(screen.getByRole("main")).toHaveTextContent("Proyectos");
    expect(screen.queryByText(/database down/)).not.toBeInTheDocument();
  });

  it("offers the theme at the sidebar's foot in the account's place", () => {
    renderWithIntl(
      <ShellPlacement value="sidebar">
        <FrameCorner theme>
          <Down />
        </FrameCorner>
      </ShellPlacement>,
    );

    expect(screen.getByRole("radiogroup", { name: "Tema" })).toBeInTheDocument();
  });

  it("adds no second theme to the ☰ menu, which has its own", () => {
    renderWithIntl(
      <ShellPlacement value="menu">
        <FrameCorner theme>
          <Down />
        </FrameCorner>
      </ShellPlacement>,
    );

    expect(screen.queryByRole("radiogroup", { name: "Tema" })).not.toBeInTheDocument();
  });
});
