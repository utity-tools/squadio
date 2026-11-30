// The foundations' values, as the site shows them. foundations.test.ts checks them against
// src/app/globals.css, so the site cannot describe a system the app does not have.

/** Gaps and padding, in rem. */
export const SPACING = [
  { rem: 0.125, level: "inner", use: "lead" },
  { rem: 0.25, level: "inner", use: "lines" },
  { rem: 0.375, level: "inner", use: "label" },
  { rem: 0.5, level: "component", use: "buttons" },
  { rem: 0.75, level: "component", use: "cells" },
  { rem: 1, level: "component", use: "rows" },
  { rem: 1.5, level: "page", use: "blocks" },
  { rem: 2, level: "page", use: "sections" },
  { rem: 3, level: "page", use: "chapters" },
] as const;

/** The seven sizes: rem, then unitless line height. Display grows with the window. */
export const TYPE = [
  { name: "display", size: [2.125, 3.25], line: 1.08, heading: true },
  { name: "page", size: [1.625], line: 1.25, heading: true },
  { name: "title", size: [1.125], line: 1.4, heading: true },
  { name: "heading", size: [1], line: 1.5, heading: true },
  { name: "body", size: [0.875], line: 1.43, heading: false },
  { name: "small", size: [0.8125], line: 1.5, heading: false },
  { name: "caption", size: [0.75], line: 1.34, heading: false },
] as const;

/** Pairs of tokens with the contrast they need and the one they have in each theme. */
export const CONTRAST = [
  { over: "foreground", under: "background", use: "text", floor: 4.5, light: 19.89, dark: 19.05 },
  {
    over: "muted-foreground",
    under: "background",
    use: "muted",
    floor: 4.5,
    light: 6.02,
    dark: 8.91,
  },
  {
    over: "muted-foreground",
    under: "muted",
    use: "mutedOnGrey",
    floor: 4.5,
    light: 5.47,
    dark: 6.67,
  },
  {
    over: "brand-solid-foreground",
    under: "brand-solid",
    use: "primary",
    floor: 4.5,
    light: 5.32,
    dark: 5.32,
  },
  {
    over: "status-bad-foreground",
    under: "status-bad",
    use: "danger",
    floor: 4.5,
    light: 4.57,
    dark: 8.32,
  },
  { over: "alt-foreground", under: "alt", use: "alternative", floor: 4.5, light: 5.38, dark: 7.6 },
  { over: "status-ok-text", under: "background", use: "ok", floor: 4.5, light: 5.95, dark: 10.14 },
  {
    over: "status-warn-text",
    under: "background",
    use: "warn",
    floor: 4.5,
    light: 5.57,
    dark: 10.73,
  },
  { over: "status-bad-text", under: "background", use: "bad", floor: 4.5, light: 5.79, dark: 8.32 },
  { over: "brand-text", under: "background", use: "brand", floor: 4.5, light: 5.55, dark: 8.21 },
  { over: "ring", under: "background", use: "focus", floor: 3, light: 4.82, dark: 7.56 },
  { over: "input", under: "background", use: "control", floor: 3, light: 3.17, dark: 3.75 },
] as const;

/** Corners, in rem. */
export const RADII = [
  { name: "sm", rem: 0.375 },
  { name: "md", rem: 0.5 },
  { name: "lg", rem: 0.625 },
  { name: "xl", rem: 0.875 },
] as const;

/** Milliseconds. */
export const DURATIONS = [
  { name: "fast", ms: 120 },
  { name: "base", ms: 180 },
  { name: "layout", ms: 240 },
  { name: "count", ms: 400 },
] as const;

/** Columns, in rem. */
export const COLUMNS = [
  { name: "standalone", rem: 27.5 },
  { name: "dialog", rem: 35 },
  { name: "form", rem: 42 },
  { name: "dialog-wide", rem: 45 },
  { name: "settings", rem: 60 },
  { name: "page", rem: 77.5 },
] as const;
