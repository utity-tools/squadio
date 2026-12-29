import { render, screen } from "@testing-library/react";
import { Component, type ComponentType, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TeamCanvasProps } from "./team-canvas";

const download = vi.fn<() => Promise<ComponentType>>();
const props = {} as TeamCanvasProps;

/** Reads the module anew, as a page on a screen this wide would. */
async function openPage({ wide }: { wide: boolean }) {
  vi.resetModules();
  vi.stubGlobal("matchMedia", () => ({ matches: wide }));
  vi.doMock("./load-team-canvas", () => ({ loadTeamCanvas: download }));
  return (await import("./lazy-team-canvas")).TeamCanvas;
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override render() {
    return this.state.failed ? "Error screen" : this.props.children;
  }
}

beforeEach(() => {
  download.mockReset().mockResolvedValue(() => "The tree");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the team tree, on demand", () => {
  it("starts its download with the page on a wide screen, and draws it once", async () => {
    const TeamCanvas = await openPage({ wide: true });
    expect(download).toHaveBeenCalledTimes(1);

    render(<TeamCanvas {...props} />);

    expect(await screen.findByText("The tree")).toBeInTheDocument();
    expect(download).toHaveBeenCalledTimes(1);
  });

  it("waits to be opened on a phone", async () => {
    const TeamCanvas = await openPage({ wide: false });
    expect(download).not.toHaveBeenCalled();

    render(<TeamCanvas {...props} />);

    expect(await screen.findByText("The tree")).toBeInTheDocument();
  });

  it("leads to the error screen when it fails, and tries again when opened again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    download.mockRejectedValueOnce(new Error("offline"));
    const TeamCanvas = await openPage({ wide: false });
    const page = (
      <Boundary>
        <TeamCanvas {...props} />
      </Boundary>
    );

    const { unmount } = render(page);
    expect(await screen.findByText("Error screen")).toBeInTheDocument();
    unmount();

    render(page);
    expect(await screen.findByText("The tree")).toBeInTheDocument();
  });

  it("asks again on opening when the early download failed", async () => {
    download.mockRejectedValueOnce(new Error("offline"));
    const TeamCanvas = await openPage({ wide: true });

    render(<TeamCanvas {...props} />);

    expect(await screen.findByText("The tree")).toBeInTheDocument();
    expect(download).toHaveBeenCalledTimes(2);
  });
});
