import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BackgroundFilm } from "./background-film";
import { ROLE_COVERED, liveFiguresFilm } from "./films";

// jsdom has no matchMedia: each test says whether the screen is wide and whether the visitor asks
// for reduced motion, and can change it while the film is on screen.
let wide = true;
let reduce = false;
const listeners = new Set<() => void>();

function setMedia(next: { wide?: boolean; reduce?: boolean }) {
  wide = next.wide ?? wide;
  reduce = next.reduce ?? reduce;
  act(() => listeners.forEach((listener) => listener()));
}

afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  wide = true;
  reduce = false;
  listeners.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      get matches() {
        // The film plays on a wide screen, or any screen if the page asks, to a visitor who does
        // not ask for reduced motion.
        if (query.includes("min-width")) return wide && !reduce;
        return query.includes("no-preference") ? !reduce : false;
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    })),
  );
});

function renderFilm(film = ROLE_COVERED) {
  const { container } = render(<BackgroundFilm film={film} />);
  return {
    root: container.firstElementChild as HTMLElement,
    video: () => container.querySelector("video"),
    poster: () => container.querySelector("picture"),
  };
}

describe("BackgroundFilm", () => {
  it("is decoration: hidden from assistive technology, with an empty alt", () => {
    const { root, poster } = renderFilm();

    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(poster()?.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("plays the film, AV1 first, muted, inline, once and without controls", () => {
    const { video } = renderFilm();

    const film = video();
    expect(film).not.toBeNull();
    expect(film?.autoplay).toBe(true);
    expect(film?.muted).toBe(true);
    expect(film).toHaveAttribute("playsinline");
    expect(film).toHaveAttribute("preload", "auto");
    expect(film?.loop).toBe(false);
    expect(film?.controls).toBe(false);
    expect(
      Array.from(film?.querySelectorAll("source") ?? [], (source) => [source.src, source.type]),
    ).toEqual([
      [
        expect.stringMatching(/\/film\/rol-cubierto-v2\.av1\.mp4$/),
        'video/mp4; codecs="av01.0.09M.10"',
      ],
      [
        expect.stringMatching(/\/film\/rol-cubierto-v2\.h264\.mp4$/),
        'video/mp4; codecs="avc1.640032"',
      ],
    ]);
  });

  it("fades the film in only once it plays, so a blocked autoplay keeps the poster", () => {
    const { video } = renderFilm();

    expect(video()).toHaveClass("opacity-0");
    fireEvent.canPlay(video()!);
    expect(video()).toHaveClass("opacity-0");

    fireEvent.playing(video()!);

    expect(video()).toHaveClass("opacity-100", "duration-1000", "ease-out");
  });

  it("shows the poster and no film on a narrow screen", () => {
    wide = false;
    const { video, poster } = renderFilm();

    expect(video()).toBeNull();
    expect(poster()).not.toBeNull();
  });

  it("plays a film with a cut for phones there too, with its first frame as the poster", () => {
    wide = false;
    const { video, poster } = renderFilm(liveFiguresFilm("es"));

    expect(poster()?.querySelector("source[media='(max-width: 47.999rem)']")).toBeNull();
    // The phone's 720p cut comes first, for phones alone; the browser takes the first that fits.
    expect(
      Array.from(video()?.querySelectorAll("source") ?? [], (source) => [
        source.getAttribute("src"),
        source.getAttribute("media"),
      ]),
    ).toEqual([
      ["/film/live-figures-v1-720p.es.av1.mp4", "(max-width: 47.999rem)"],
      ["/film/live-figures-v1-720p.es.h264.mp4", "(max-width: 47.999rem)"],
      ["/film/live-figures-v1.es.av1.mp4", null],
      ["/film/live-figures-v1.es.h264.mp4", null],
    ]);
  });

  it("shows the last frame and no film to a visitor who saves data", () => {
    vi.stubGlobal("navigator", { ...navigator, connection: { saveData: true } });
    const { video, poster } = renderFilm(liveFiguresFilm("es"));

    expect(video()).toBeNull();
    expect(poster()?.querySelector("img")).toHaveAttribute(
      "src",
      "/film/live-figures-v1.es-last.jpg",
    );
  });

  it("shows the poster and no film to a visitor who asks for reduced motion", () => {
    reduce = true;
    const { video } = renderFilm();

    expect(video()).toBeNull();
  });

  it("takes the film away when the visitor asks for reduced motion while it plays", () => {
    const { video } = renderFilm();
    expect(video()).not.toBeNull();

    setMedia({ reduce: true });

    expect(video()).toBeNull();
  });

  it("fades the film in again when it comes back, after a narrow screen took it away", () => {
    const { video } = renderFilm();
    fireEvent.playing(video()!);

    setMedia({ wide: false });
    setMedia({ wide: true });

    expect(video()).toHaveClass("opacity-0");
  });

  it("chooses its poster without script: none on a phone, the last frame with reduced motion", () => {
    const { poster } = renderFilm();

    const sources = Array.from(poster()?.querySelectorAll("source") ?? [], (source) => ({
      media: source.getAttribute("media"),
      srcSet: source.getAttribute("srcset"),
    }));
    expect(sources).toEqual([
      { media: "(max-width: 47.999rem)", srcSet: expect.stringMatching(/^data:image\/gif/) },
      { media: "(prefers-reduced-motion: reduce)", srcSet: "/film/rol-cubierto-v2-last.jpg" },
    ]);
    // Anything else shows the first frame, which the film then fades in over.
    expect(poster()?.querySelector("img")).toHaveAttribute(
      "src",
      "/film/rol-cubierto-v2-first.jpg",
    );
    expect(poster()?.querySelector("img")).toHaveAttribute("fetchpriority", "high");
  });
});
