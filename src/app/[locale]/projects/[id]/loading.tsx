import { getTranslations } from "next-intl/server";

import { AppShell } from "@/components/shell/app-shell";
import { Skeleton } from "@/components/ui/skeleton";

// The shell stays put while the project loads; the trail and the account arrive with the page.
export default async function Loading() {
  const t = await getTranslations("Project");
  return (
    <AppShell scope="app" current="inside-projects">
      <main className="flex w-full max-w-page flex-col gap-6 px-8 py-8 max-sm:px-4">
        <p role="status" className="sr-only">
          {t("loading")}
        </p>
        <div aria-hidden className="flex flex-col gap-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-96 max-w-full" />
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex flex-col gap-6">
              <Skeleton className="h-44 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>
      </main>
    </AppShell>
  );
}
