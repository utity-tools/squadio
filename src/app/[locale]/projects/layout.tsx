import { ColumnChoiceProvider } from "@/components/comparison/column-choice";

// A choice made from a comparison waits here, above `[id]`, until the page shows it: a visitor's
// first choice redirects to their copy's comparison, which mounts the page again.
export default function ProjectsLayout({ children }: LayoutProps<"/[locale]/projects">) {
  return <ColumnChoiceProvider>{children}</ColumnChoiceProvider>;
}
