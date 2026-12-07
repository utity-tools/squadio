import { useSyncExternalStore } from "react";

/** The browser's default: what a page gets when the reader has not changed it. */
const DEFAULT_ROOT_FONT_SIZE = 16;

function read(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || DEFAULT_ROOT_FONT_SIZE;
}

/** A hidden probe one rem wide resizes when the reader changes the browser's font size. */
function subscribe(changed: () => void): () => void {
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText =
    "position:absolute;visibility:hidden;pointer-events:none;width:1rem;height:0;top:0;left:0";
  document.body.append(probe);
  const observer = new ResizeObserver(changed);
  observer.observe(probe);
  return () => {
    observer.disconnect();
    probe.remove();
  };
}

/**
 * The pixels to the rem of the page's root (E-04): the tree's layout is in rem, and the canvas
 * multiplies by this, so the cards and their places grow with the reader's font.
 */
export function useRootFontSize(): number {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_ROOT_FONT_SIZE);
}
