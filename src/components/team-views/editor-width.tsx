"use client";

import {
  type ReactNode,
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

// The editor lays itself out by its own width (ADR 0019): `@container/editor` for the styles, and
// this, at the same steps, for what CSS cannot say: which view opens, whether the team is edited
// and where a control is drawn.

/** Tailwind's `@3xl`: from here up the team stands beside the card, and is edited. */
const WIDE_REM = 48;
/** Tailwind's `@4xl`: from here up the bench docks under the team and the view's tools float. */
const LARGE_REM = 56;

type Width = { wide: boolean | null; large: boolean };

const EditorWidthContext = createContext<Width>({ wide: null, large: false });

/** The editor's root: the container its parts lay out by, whose width it tells them. */
export function EditorWidth({ className, children }: { className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState<boolean | null>(null);
  const [large, setLarge] = useState(false);

  // Before the first paint, so a page never shows one width's controls and then the other's.
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      // Unrounded, as the container queries measure it: rounded, a zoomed page could be wide here
      // and narrow there.
      const { width } = element.getBoundingClientRect();
      // A page Next.js keeps hidden has no width: it stays as it was left.
      if (width === 0) return;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setWide(width >= WIDE_REM * rem);
      setLarge(width >= LARGE_REM * rem);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const width = useMemo(() => ({ wide, large }), [wide, large]);
  return (
    <EditorWidthContext value={width}>
      <div ref={root} className={className}>
        {children}
      </div>
    </EditorWidthContext>
  );
}

/** Whether the team stands beside the card; null on the server and until it is measured. */
export function useWideEditor(): boolean | null {
  return useContext(EditorWidthContext).wide;
}

/** Whether the bench docks and the view's tools float; false until it is measured. */
export function useLargeEditor(): boolean {
  return useContext(EditorWidthContext).large;
}
