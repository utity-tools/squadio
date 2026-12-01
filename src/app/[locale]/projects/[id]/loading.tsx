import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/shell/app-shell";
import { Skeleton, SkeletonPanel } from "@/components/ui/skeleton";

// The shell stays put while the project loads; the trail and the account arrive with the page.
export default async function Loading() {
  const t = await getTranslations("Project");
  return (
    <AppShell scope="app" current="inside-projects" account={null}>
      <main className="flex w-full max-w-page flex-col gap-6 px-8 py-8 max-sm:px-4">
        <p role="status" className="sr-only">
          {t("loading")}
        </p>
        <div aria-hidden className="flex flex-col gap-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-96 max-w-full" />
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex flex-col gap-6">
              <SkeletonPanel rows={2} />
              <SkeletonPanel rows={1} />
            </div>
            <SkeletonPanel rows={4} />
          </div>
        </div>
      </main>
    </AppShell>
  );
}
