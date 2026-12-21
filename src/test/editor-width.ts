import { type ReactNode, useSyncExternalStore } from "react";

// The editor's width for tests, which jsdom does not lay out: what `stubScreen` says instead of a
// measure. Use it with
// `vi.mock("@/components/team-views/editor-width", () => import("@/test/editor-width"))`.

const useMatches = <T>(query: string, unknown: T) =>
  useSyncExternalStore<boolean | T>(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => unknown,
  );

export const useWideEditor = () => useMatches("(min-width: 48rem)", null);
export const useLargeEditor = () => useMatches("(min-width: 56rem)", false);

/** Its container, which measures nothing here. */
export const EditorWidth = ({ children }: { children: ReactNode }) => children;
