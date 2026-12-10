"use client";

import { useState, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

import type { Film } from "./films";

// A background film (ADR 0018): decoration behind a page, which goes with it and never competes
// with it. It plays once and holds on its last frame. Its poster shows while it loads, and it fades
// in once it plays. Unless a page asks for it on phones too, a phone gets neither, and visitors who
// ask for reduced motion get the last frame, still. The films themselves are in films.ts.

/** Below the md breakpoint (48rem) there is no film, unless the page asks for one. */
const STILL = "(prefers-reduced-motion: no-preference)";
const PLAYS = `(min-width: 48rem) and ${STILL}`;
const NARROW = "(max-width: 47.999rem)";
/** A transparent pixel: the poster a phone gets, so it downloads no frame. */
const NOTHING = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/**
 * Whether the film plays here. The server and the first render on the client say no, so the
 * video is never in the server's HTML: a phone or a reduced-motion visitor never fetches it.
 */
function usePlays(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

type BackgroundFilmProps = {
  film: Film;
  /** Where the frame is anchored when the screen crops it, as `object-position` utilities. */
  className?: string;
  /** Play on phones too: for a page whose film is its main picture, such as the landing's hero. */
  phones?: boolean;
};

/** The film, filling its positioned parent, behind whatever comes after it. */
export function BackgroundFilm({ film, className, phones = false }: BackgroundFilmProps) {
  const plays = usePlays(phones ? STILL : PLAYS);
  const media = cn("absolute inset-0 size-full object-cover", className);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* The browser picks the poster before any script runs; the first match wins. */}
      <picture>
        {!phones && <source media={NARROW} srcSet={NOTHING} />}
        <source media="(prefers-reduced-motion: reduce)" srcSet={film.last} />
        {/* A plain image: the frame must match the film's pixels at the fade-in, unre-encoded. */}
        <img src={film.first} alt="" fetchPriority="high" decoding="async" className={media} />
      </picture>
      {plays && <FilmVideo film={film} className={media} />}
    </div>
  );
}

/** The video itself: each time it mounts it starts unseen and fades in once it plays. */
function FilmVideo({ film, className }: { film: Film; className: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <video
      autoPlay
      muted
      playsInline
      preload="auto"
      disablePictureInPicture
      tabIndex={-1}
      onPlaying={() => setPlaying(true)}
      className={cn(
        className,
        "transition-opacity duration-1000 ease-out",
        playing ? "opacity-100" : "opacity-0",
      )}
    >
      <source src={film.av1.src} type={`video/mp4; codecs="${film.av1.codecs}"`} />
      <source src={film.h264.src} type={`video/mp4; codecs="${film.h264.codecs}"`} />
    </video>
  );
}
