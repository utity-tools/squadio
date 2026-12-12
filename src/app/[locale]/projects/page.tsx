import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { NewProjectSheet } from "@/components/projects/new-project-sheet";
import { ProjectsEmpty } from "@/components/projects/projects-empty";
import { ProjectsList } from "@/components/projects/projects-list";
import { AppPage } from "@/components/shell/app-page";
import { PageBar } from "@/components/shell/page-bar";
import { db } from "@/db/client";
import { loadPortfolio } from "@/db/load-portfolio";
import { currentOrganizationAccess } from "@/db/request-access";
import { assertLocale, currentLocale } from "@/i18n/locale";
import { redirect } from "@/i18n/navigation";
import { abilitiesOf } from "@/lib/access/abilities";
import { madridToday } from "@/lib/bench/occupancy";

import { createNewProject } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Projects");
  return { title: t("title") };
}

/** The organization's projects (board 05), each with the scenario and margin that speak for it. */
export default async function ProjectsPage({ searchParams }: PageProps<"/[locale]/projects">) {
  await assertLocale();
  const t = await getTranslations("Projects");
  return (
    <AppPage current="projects">
      <Suspense fallback={<PageBar crumbs={[{ label: t("title") }]} title={t("title")} />}>
        <ProjectsContent searchParams={searchParams} />
      </Suspense>
    </AppPage>
  );
}

/** What this request's organization holds: it reads the session, the cookie and the query. */
async function ProjectsContent({
  searchParams,
}: Pick<PageProps<"/[locale]/projects">, "searchParams">) {
  const access = await currentOrganizationAccess(await searchParams);
  if (!access) return redirect({ href: "/organization", locale: await currentLocale() });
  // Occupancy is measured on today in Madrid: a value of the request, never of a prerender.
  await connection();
  const portfolio = await loadPortfolio(db, access.context, madridToday(new Date()));
  // Creating a project writes its price, so only a member with rate access may (ADR 0005); a
  // visitor's copy and the demo never offer it.
  // A viewer edits nothing (ADR 0015).
  const canCreate = abilitiesOf(access.context, access.member).writeMoney;
  const t = await getTranslations("Projects");
  if (portfolio.projects.length === 0) {
    return (
      <>
        <PageBar crumbs={[{ label: t("title") }]} title={t("title")} />
        <ProjectsEmpty
          action={canCreate ? <NewProjectSheet action={createNewProject} trigger="create" /> : null}
        />
      </>
    );
  }
  // ADR 0017, GitHub's issues: the title with the main action at its right, then the list.
  return (
    <>
      <PageBar
        crumbs={[{ label: t("title") }]}
        title={t("title")}
        actions={canCreate && <NewProjectSheet action={createNewProject} trigger="new" />}
      />
      <ProjectsList portfolio={portfolio} label={t("title")} />
    </>
  );
}
