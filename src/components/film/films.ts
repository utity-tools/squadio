// The background films (ADR 0018) and their files in public/film. Plain data, outside the client
// component that plays them, so a server component can pick one.

type Cut = {
  /** AV1, small; most browsers play it. */
  av1: { src: string; codecs: string };
  /** H.264, for browsers without AV1, such as Safari on a Mac without an AV1 decoder. */
  h264: { src: string; codecs: string };
};

export type Film = Cut & {
  /** A lighter cut for phones, 720p at 30 fps. A film without one does not play on phones. */
  phone?: Cut;
  /** The first frame: shown while the film loads, so the fade-in has no jump. */
  first: string;
  /** The last frame: what the film holds on, shown alone with reduced motion. */
  last: string;
};

/** «Rol cubierto»: Sara Molina covers the open DevOps role and the decision turns ready. */
export const ROLE_COVERED: Film = {
  av1: { src: "/film/rol-cubierto-v2.av1.mp4", codecs: "av01.0.09M.10" },
  h264: { src: "/film/rol-cubierto-v2.h264.mp4", codecs: "avc1.640032" },
  first: "/film/rol-cubierto-v2-first.jpg",
  last: "/film/rol-cubierto-v2-last.jpg",
};

/**
 * «Cifras vivas» (live figures), the landing's hero (ADR 0018): a collaborator removes Plan C's
 * extra junior and the margin climbs to Plan A's breakdown, rendered from the engine's figures
 * (`src/lib/landing/visuals.ts`). One cut per language, since its words are pixels.
 */
export function liveFiguresFilm(locale: string): Film {
  const language = locale === "en" ? "en" : "es";
  const name = `/film/live-figures-v1.${language}`;
  const phone = `/film/live-figures-v1-720p.${language}`;
  return {
    av1: { src: `${name}.av1.mp4`, codecs: "av01.0.09M.10" },
    h264: { src: `${name}.h264.mp4`, codecs: "avc1.640032" },
    phone: {
      av1: { src: `${phone}.av1.mp4`, codecs: "av01.0.05M.10" },
      h264: { src: `${phone}.h264.mp4`, codecs: "avc1.64001F" },
    },
    first: `${name}-first.jpg`,
    last: `${name}-last.jpg`,
  };
}
