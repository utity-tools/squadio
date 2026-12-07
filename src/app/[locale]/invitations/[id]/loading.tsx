import { getTranslations } from "next-intl/server";

import { Skeleton } from "@/components/ui/skeleton";
import { Standalone } from "@/components/ui/standalone";

// The standalone page stays put while the session and the invitation are read (P-06): the card's
// shape is there, as an invitation that can be accepted draws it (D-13), and its words arrive with
// the page: the title and who invites, the two rows of what the role allows, the button and when
// it expires.
export default async function Loading() {
  const t = await getTranslations("Invitation");
  return (
    <Standalone>
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <div aria-hidden className="flex flex-col gap-6 rounded-xl border bg-card px-6 py-8">
        <div className="flex flex-col items-center gap-2">
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <div className="flex flex-col gap-6">
          <div className="divide-y rounded-lg border">
            {[0, 1].map((row) => (
              <div key={row} className="flex gap-3 px-4 py-3">
                <Skeleton className="h-4 w-16 shrink-0" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
          <div className="flex flex-col items-center gap-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      </div>
    </Standalone>
  );
}
