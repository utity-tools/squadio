// The app's colours (src/app/globals.css); src/app/global-error.test.tsx checks they are the same.
const LIGHT = `
  color-scheme: light;
  --background: oklch(1 0 0);
  --foreground: oklch(0.141 0.005 285.823);
  --card: oklch(1 0 0);
  --muted: oklch(0.967 0.001 286.375);
  --muted-foreground: oklch(0.5 0.016 285.938);
  --border: oklch(0.92 0.004 286.32);
  --input: oklch(0.655 0.012 286);
  --subtle: color-mix(in oklab, var(--muted) 50%, var(--background));
  --ring: oklch(0.552 0.016 285.938);
  --brand-solid: oklch(0.531 0.205 268.6);
  --brand-solid-foreground: oklch(0.985 0 0);
`;
const DARK = `
  color-scheme: dark;
  --background: oklch(0.141 0.005 285.823);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.21 0.006 285.885);
  --muted: oklch(0.274 0.006 286.033);
  --muted-foreground: oklch(0.75 0.015 286.067);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(0.53 0.012 286);
  --ring: oklch(0.705 0.015 286.067);
`;

/** Without a stylesheet of its own: Next.js gives this page none, and the app's may have failed. */
export const STYLES = `
:root {${LIGHT}}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {${DARK}} }
:root[data-theme="dark"] {${DARK}}
* { box-sizing: border-box; margin: 0; }
body {
  display: grid; place-items: center; min-height: 100dvh; padding: 1rem;
  background: var(--subtle); color: var(--foreground);
  font: 0.875rem/1.43 system-ui, sans-serif;
}
main {
  display: grid; gap: 1.5rem; width: 100%; max-width: 27.5rem; padding: 2rem 1.5rem;
  border: 1px solid var(--border); border-radius: 0.875rem; background: var(--card);
}
h1 { font-size: 1.625rem; line-height: 1.25; font-weight: 600; letter-spacing: -0.02em; text-wrap: balance; }
h1 + p { margin-top: 0.25rem; color: var(--muted-foreground); }
.ways { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.ways > * {
  display: inline-flex; align-items: center; min-height: 2.25rem; padding: 0.25rem 1rem;
  border: 1px solid var(--input); border-radius: 0.5rem; background: transparent;
  color: inherit; font: inherit; font-weight: 500; text-decoration: none; cursor: pointer;
}
.ways > button {
  border-color: transparent; background: var(--brand-solid); color: var(--brand-solid-foreground);
}
.ways > :focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
.reference { font-size: 0.8125rem; color: var(--muted-foreground); }
.reference span { user-select: all; }
@media (pointer: coarse) { .ways > * { min-height: 2.75rem; } }
`;
