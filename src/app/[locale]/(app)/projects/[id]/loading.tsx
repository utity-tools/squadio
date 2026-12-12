import { getTranslations } from "next-intl/server";

import { PageMain } from "@/components/shell/page-main";
import { Skeleton, SkeletonPanel } from "@/components/ui/skeleton";

// The layout's frame stays put while the project loads; its bar arrives with the page.
export default async function Loading() {
  const t = await getTranslations("Project");
  return (
    <PageMain>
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
    </PageMain>
  );
}
