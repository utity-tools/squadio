"use client";

import { useTranslations } from "next-intl";

import { useOverAllocationDetail } from "@/components/team-views/over-allocation";
import { Alert, AlertTitle } from "@/components/ui/alert";
import type { OverAllocatedWeek } from "@/lib/load/over-allocation";

/**
 * Rule c before confirming, in the words the team then flags it with. It never blocks. The live
 * region is there from the start, so a warning that appears is heard; empty, it takes no room.
 */
export function OverAllocationWarning({ weeks }: { weeks: readonly OverAllocatedWeek[] }) {
  const t = useTranslations("TeamEditing");
  const tFlag = useTranslations("OverAllocation");
  const detail = useOverAllocationDetail();
  return (
    <div role="status" className="empty:-mt-4">
      {weeks.length > 0 && (
        <Alert tone="warn">
          <AlertTitle>{tFlag("flag")}</AlertTitle>
          <p>{detail(weeks)}</p>
          <p>{t("overAllocationAllowed")}</p>
        </Alert>
      )}
    </div>
  );
}
