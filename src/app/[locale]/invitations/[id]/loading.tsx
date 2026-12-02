import { getTranslations } from "next-intl/server";

import { Skeleton } from "@/components/ui/skeleton";
import { Standalone } from "@/components/ui/standalone";

// The standalone page stays put while the session and the invitation are read (P-06): the card's
// shape is there, and its words arrive with the page.
export default async function Loading() {
  const t = await getTranslations("Invitation");
  return (
    <Standalone>
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <div
        aria-hidden
        className="flex flex-col items-center gap-6 rounded-xl border bg-card px-6 py-8"
      >
        <div className="flex w-full flex-col items-center gap-2">
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </Standalone>
  );
}
