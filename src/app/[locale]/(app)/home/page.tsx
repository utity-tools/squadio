import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { Dashboard } from "@/components/dashboard/dashboard";
import { NewProjectSheet } from "@/components/projects/new-project-sheet";
import { HomeLoading } from "@/components/shell/page-loading";
import { PageMain } from "@/components/shell/page-main";
import { db } from "@/db/client";
import { loadPortfolio } from "@/db/load-portfolio";
import { currentOrganizationAccess } from "@/db/request-access";
import { assertLocale, currentLocale } from "@/i18n/locale";
import { redirect } from "@/i18n/navigation";
import { abilitiesOf } from "@/lib/access/abilities";
import { madridToday } from "@/lib/bench/occupancy";

import { createNewProject } from "../projects/actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Dashboard");
  return { title: t("title") };
}

/** Inicio: the organization at a glance. `/` is the public landing. */
export default async function HomePage({ searchParams }: PageProps<"/[locale]/home">) {
  await assertLocale();
  return (
    <PageMain>
      <Suspense fallback={<HomeLoading />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </PageMain>
  );
}

/** What this request's organization holds: it reads the session, the cookie and the query. */
async function DashboardContent({
  searchParams,
}: Pick<PageProps<"/[locale]/home">, "searchParams">) {
  const access = await currentOrganizationAccess(await searchParams);
  if (!access) return redirect({ href: "/organization", locale: await currentLocale() });
  // Occupancy is measured on today in Madrid: a value of the request, never of a prerender.
  await connection();
  const today = madridToday(new Date());
  const portfolio = await loadPortfolio(db, access.context, today);
  const shell = await getTranslations("Shell");
  // As on Proyectos: a member with rate access who may edit creates projects (ADR 0005, 0015).
  const can = abilitiesOf(access.context, access.member);
  const newProject = can.writeMoney && {
    next: <NewProjectSheet action={createNewProject} trigger="new" />,
    later: <NewProjectSheet action={createNewProject} trigger="new" quiet />,
  };
  return (
    <Dashboard
      portfolio={portfolio}
      organization={access.name ?? shell("demoOrganization")}
      today={today}
      // Choosing needs rate access and editing; a visitor chooses in their copy (ADR 0011, 0015).
      canDecide={can.choose}
      {...(newProject && { newProject })}
    />
  );
}
