// The index of /design-system: its pages and their sections. The words are in
// messages/design-system, under each section's id, and the samples in src/components/design-system.

/** Whether the app already has it, or a later slice of the redesign will bring it. */
export type Availability = "available" | "inDesign";

/** A section's code names it in tasks and reviews: it is written, so a new section moves none. */
export const SITE_PAGES = [
  {
    slug: "foundations",
    group: "base",
    sections: [
      { id: "spacing", code: "F-01", state: "available" },
      { id: "type", code: "F-02", state: "available" },
      { id: "colour", code: "F-03", state: "available" },
      { id: "surfaces", code: "F-04", state: "available" },
      { id: "icons", code: "F-05", state: "available" },
      { id: "motion", code: "F-06", state: "available" },
      { id: "layers", code: "F-07", state: "available" },
      { id: "words", code: "F-08", state: "available" },
      { id: "units", code: "F-09", state: "available" },
    ],
  },
  {
    slug: "components",
    group: "base",
    sections: [
      { id: "buttons", code: "C-01", state: "available" },
      { id: "chips", code: "C-02", state: "available" },
      { id: "fields", code: "C-03", state: "available" },
      { id: "notices", code: "C-04", state: "available" },
      { id: "tables", code: "C-05", state: "available" },
      { id: "inputs", code: "C-06", state: "available" },
      { id: "menus", code: "C-07", state: "available" },
      { id: "toasts", code: "C-08", state: "available" },
    ],
  },
  {
    slug: "patterns",
    group: "base",
    sections: [
      { id: "list", code: "P-01", state: "available" },
      { id: "checks", code: "P-02", state: "available" },
      { id: "timeline", code: "P-03", state: "available" },
      { id: "form", code: "P-04", state: "available" },
      { id: "settings", code: "P-05", state: "available" },
      { id: "standalone", code: "P-06", state: "available" },
      { id: "phone", code: "P-07", state: "available" },
    ],
  },
  {
    slug: "navigation",
    group: "product",
    sections: [
      { id: "sidebar", code: "N-01", state: "available" },
      { id: "breadcrumbs", code: "N-02", state: "available" },
      { id: "phone-menu", code: "N-03", state: "available" },
      { id: "organization-switch", code: "N-04", state: "available" },
    ],
  },
  {
    slug: "decisions",
    group: "product",
    sections: [
      { id: "decision-flow", code: "D-01", state: "available" },
      { id: "decision-box", code: "D-02", state: "available" },
      { id: "choose", code: "D-03", state: "available" },
      { id: "unchoose", code: "D-04", state: "available" },
      { id: "save-revision", code: "D-05", state: "available" },
      { id: "propose", code: "D-06", state: "available" },
      { id: "history", code: "D-07", state: "available" },
      { id: "inbox", code: "D-08", state: "available" },
      { id: "change-role", code: "D-09", state: "available" },
      { id: "remove", code: "D-10", state: "available" },
      { id: "delete", code: "D-11", state: "available" },
      { id: "example-team", code: "D-12", state: "available" },
      { id: "invitation", code: "D-13", state: "available" },
      { id: "save-stopped", code: "D-14", state: "available" },
    ],
  },
  {
    slug: "actions",
    group: "product",
    sections: [
      { id: "project-form", code: "A-01", state: "available" },
      { id: "category-form", code: "A-02", state: "available" },
      { id: "person-form", code: "A-03", state: "available" },
      { id: "team-member", code: "A-04", state: "available" },
      { id: "compare-selection", code: "A-05", state: "available" },
      { id: "invite", code: "A-06", state: "available" },
    ],
  },
  {
    slug: "editor",
    group: "product",
    sections: [
      { id: "editor-bar", code: "E-01", state: "available" },
      { id: "scenario-card", code: "E-02", state: "available" },
      { id: "result", code: "E-03", state: "available" },
      { id: "tree-card", code: "E-04", state: "available" },
      { id: "bench", code: "E-05", state: "available" },
      { id: "drag", code: "E-06", state: "available" },
      { id: "team-table", code: "E-07", state: "available" },
      { id: "canvas-tools", code: "E-08", state: "available" },
      { id: "team-notices", code: "E-09", state: "available" },
    ],
  },
  {
    slug: "home",
    group: "product",
    sections: [
      { id: "cards", code: "I-01", state: "available" },
      { id: "first-steps", code: "I-02", state: "available" },
      { id: "list-rows", code: "I-03", state: "available" },
      { id: "scenario-rows", code: "I-04", state: "available" },
      { id: "compare", code: "I-05", state: "available" },
      { id: "categories", code: "I-06", state: "available" },
      { id: "activity", code: "I-07", state: "available" },
      { id: "origin", code: "I-08", state: "available" },
    ],
  },
  {
    slug: "import",
    group: "product",
    sections: [
      { id: "upload", code: "M-01", state: "available" },
      { id: "import-steps", code: "M-02", state: "available" },
      { id: "map-columns", code: "M-03", state: "available" },
      { id: "fix", code: "M-04", state: "available" },
    ],
  },
  {
    slug: "states",
    group: "product",
    sections: [
      { id: "errors", code: "S-01", state: "available" },
      { id: "empty", code: "S-02", state: "available" },
      { id: "loading", code: "S-03", state: "available" },
      { id: "connection", code: "S-04", state: "available" },
    ],
  },
] as const satisfies readonly {
  slug: string;
  group: "base" | "product";
  sections: readonly { id: string; code: string; state: Availability }[];
}[];

export type SitePage = (typeof SITE_PAGES)[number];
export type PageSlug = SitePage["slug"];
export type SectionId = SitePage["sections"][number]["id"];

export const SITE_ROOT = "/design-system";
export const pagePath = (slug: PageSlug) => `${SITE_ROOT}/${slug}`;

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** What a search shows: the texts that hold the query, whatever their accents and case. */
export function matches(query: string, texts: readonly string[]) {
  const wanted = plain(query.trim());
  return texts.some((text) => plain(text).includes(wanted));
}
