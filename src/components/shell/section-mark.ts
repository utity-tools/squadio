import type { SidebarIcon } from "./app-sidebar";

/** The sections of the app that have a page, each at `/<section>`. */
export type Section = Extract<SidebarIcon, "home" | "projects" | "people" | "organization">;

/**
 * How a section is marked on the route whose segments, below the app's layout, are these: its own
 * page (`true`), a page inside it (`"section"`), such as a project in Proyectos, or neither.
 */
export function sectionMark(section: Section, segments: string[]): boolean | "section" {
  if (segments[0] !== section) return false;
  return segments.length === 1 || "section";
}
