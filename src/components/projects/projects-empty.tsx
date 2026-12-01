import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

import { StatePanel } from "@/components/ui/state-panel";

/**
 * The projects list of an organization without projects (board 05). `action` is «Crear proyecto»,
 * for whoever may create one; without it the app offers nothing it cannot do.
 */
export function ProjectsEmpty({ action }: { action?: ReactNode }) {
  const t = useTranslations("Projects.empty");
  // Not a fixed id: Next.js keeps the previous page, hidden, in the document.
  const titleId = useId();

  return (
    <section aria-labelledby={titleId}>
      <StatePanel
        scene="projects"
        level={2}
        title={t("title")}
        text={t("description")}
        titleId={titleId}
        actions={action}
      />
    </section>
  );
}
