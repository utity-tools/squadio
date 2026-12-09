import { GUIDE_SCENARIO_ID } from "@/lib/demo/demo-ids";

// Where the landing leads: its own sections, the demo's guide scenario and the repository.

export const REPOSITORY = "https://github.com/utity-tools/squadio";
export const DEMO = `/scenarios/${GUIDE_SCENARIO_ID}`;

/** The feature sections and «Novedades», in the page's order; the header and menu link them. */
export const SECTIONS = [
  { key: "team", href: "#equipo" },
  { key: "scenarios", href: "#escenarios" },
  { key: "dates", href: "#plazos" },
  { key: "access", href: "#permisos" },
  { key: "changelog", href: "#novedades" },
] as const;

/** The page's measure: 84 rem of content inside its gutter. */
export const WRAP = "mx-auto w-full max-w-[88rem] px-6 md:px-8 lg:px-12";
