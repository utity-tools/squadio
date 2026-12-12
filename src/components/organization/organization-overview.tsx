import { useTranslations } from "next-intl";

import { PageBar } from "@/components/shell/page-bar";
import { buttonVariants } from "@/components/ui/button";
import { SettingsRow, SettingsSection } from "@/components/ui/settings";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** What the page shows of the member's organization: structure only, never money. */
export type OrganizationOverviewProps = {
  name: string;
  /** Adopted from a visitor's copy: its data is the demo's synthetic example (ADR 0012). */
  example: boolean;
  projects: {
    id: string;
    name: string;
    client: string;
    scenarios: { id: string; name: string; chosen: boolean }[];
  }[];
};

/** The member's organization: its name, whether it is the demo's example, and its projects. */
export function OrganizationOverview({ name, example, projects }: OrganizationOverviewProps) {
  const t = useTranslations("Organization");
  const members = useTranslations("Members");
  return (
    <>
      <PageBar crumbs={[{ label: t("title") }]} title={name} />
      {example && (
        <p className="rounded-lg border border-amber-500/60 bg-amber-500/10 px-4 py-3 text-body text-foreground">
          {t("exampleBanner")}
        </p>
      )}
      <SettingsSection title={members("title")}>
        <SettingsRow title={members("membersHeading")}>
          <Link
            href="/organization/members"
            data-slot="button"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            {t("membersLink")}
          </Link>
        </SettingsRow>
      </SettingsSection>
      <section aria-labelledby="organization-projects" className="flex flex-col gap-3">
        <h2 id="organization-projects" className="text-title font-semibold">
          {t("projectsHeading")}
        </h2>
        {projects.length === 0 ? (
          <p className="text-body text-muted-foreground">{t("noProjects")}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {projects.map((project) => (
              <li key={project.id} className="flex flex-col gap-1">
                <p className="font-medium wrap-anywhere">
                  {t("project", { name: project.name, client: project.client })}
                </p>
                {project.scenarios.length === 0 ? (
                  <p className="text-body text-muted-foreground">{t("noScenarios")}</p>
                ) : (
                  <ul className="flex flex-col gap-1 ps-4">
                    {project.scenarios.map((scenario) => (
                      <li key={scenario.id} className="text-body">
                        <Link
                          href={`/scenarios/${scenario.id}`}
                          className="underline underline-offset-4 hover:text-foreground pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center"
                        >
                          {scenario.name}
                        </Link>
                        {scenario.chosen && (
                          <span className="text-muted-foreground"> · {t("chosen")}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
