import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The type scale's names (globals.css): without this, `text-small` would read as a colour and
// drop, or be dropped by, `text-muted-foreground`.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: { z: ["z-raised", "z-popover", "z-overlay"] },
    theme: {
      text: [
        ...["caption", "small", "body", "heading", "title", "page", "display"],
        ...[
          "hero",
          "close",
          "section",
          "statement",
          "principle",
          "tool",
          "lead",
          "menu",
          "body",
        ].map((name) => `landing-${name}`),
      ],
      "font-weight": ["landing-strong"],
      container: ["standalone", "form", "settings", "page", "dialog", "dialog-wide"],
    },
  },
});

/** Joins class names, letting later Tailwind utilities win over conflicting earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
