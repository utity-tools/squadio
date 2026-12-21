"use client";

import { ChevronDownIcon, LockIcon, TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { Link } from "@/i18n/navigation";
import type { NoticeTone, TeamNotice } from "@/lib/scenarios/team-notices";
import { cn } from "@/lib/utils";

export type TeamNoticesProps = {
  /** From `teamNotices`: heaviest first. */
  notices: readonly TeamNotice[];
  /**
   * The project's page, where costs, the price and the period are completed: only for a member
   * who edits them (Q6). Without it, a missing cost offers no «Completar».
   */
  projectHref?: string;
  /** Unchooses the scenario, from the locked notice: only where the choice can be undone. */
  unchoose?: ReactNode;
  /** Selects and focuses an assignment in the team's view: the over-allocation's and period's. */
  onShow?: (assignmentId: string) => void;
  /** The region's name, when a page holds more than one, as the design system's. */
  name?: string;
  /** Whether several start unfolded, as the design system shows them. */
  defaultOpen?: boolean;
};

const ICON_TONE: Record<NoticeTone, string> = {
  bad: "text-status-bad-text",
  warn: "text-status-warn-text",
  plain: "text-muted-foreground",
};

/**
 * The team's notices (design system, E-09): one bordered list over the team, one row per notice
 * with what happens and its remedy, heaviest first. Red blocks, amber warns, grey informs. Several
 * fold into one line, «3 avisos», with the heaviest's icon and tone, at every width (ADR 0019,
 * rule 3); a single one shows as it is. Nothing at all without notices.
 *
 * It lays out in the wrapping row it is given: open, the list takes a line of its own under it.
 */
export function TeamNotices({
  notices,
  projectHref,
  unchoose,
  onShow,
  name,
  defaultOpen = false,
}: TeamNoticesProps) {
  const t = useTranslations("TeamNotices");
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
  const text = useNoticeText();
  const heaviest = notices[0];
  const folds = notices.length > 1;
  // Once they no longer fold, the next ones start folded again.
  if (!folds && open !== defaultOpen) setOpen(defaultOpen);
  if (!heaviest) return null;

  const remedy = (notice: TeamNotice): ReactNode => {
    switch (notice.kind) {
      case "missingRate":
        return projectHref && <CompleteLink href={`${projectHref}#costs`} />;
      case "missingPrice":
      case "missingPeriod":
        return projectHref && <CompleteLink href={projectHref} />;
      case "overAllocation":
      case "outsidePeriod":
      case "uncoveredPeriod":
        return (
          onShow && (
            <Button size="xs" variant="outline" onClick={() => onShow(notice.first)}>
              {t("see")}
            </Button>
          )
        );
      case "locked":
        return notice.reason === "revision" ? unchoose : null;
      case "budgetCapExceeded":
        return null;
    }
  };

  const list = (
    <section
      aria-label={name ?? t("title")}
      data-team-notices=""
      hidden={folds && !open}
      className={cn("w-full", folds && "order-last")}
    >
      <ul id={listId} className="overflow-hidden rounded-lg border">
        {notices.map((notice) => (
          <li
            key={notice.kind}
            data-notice={notice.kind}
            data-tone={notice.tone}
            className={cn(
              "flex min-h-11 items-center gap-3 border-b px-4 py-1.5 text-small last:border-b-0",
              notice.tone === "warn" && "tint-warn",
              notice.tone === "bad" && "tint-bad",
            )}
          >
            <NoticeIcon notice={notice} />
            <p className="min-w-0 flex-1">{text(notice)}</p>
            {remedy(notice)}
          </li>
        ))}
      </ul>
    </section>
  );
  if (!folds) return list;

  return (
    <>
      <button
        type="button"
        data-tone={heaviest.tone}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className="-ms-2 inline-flex min-h-8 items-center gap-2 rounded-md px-2 text-small font-medium whitespace-nowrap hover:bg-accent pointer-coarse:min-h-11"
      >
        <NoticeIcon notice={heaviest} />
        {/* A notice that blocks is said in words too, never by its colour alone. */}
        {t(heaviest.tone === "bad" ? "foldedBlocking" : "folded", { count: notices.length })}
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-(--duration-fast) motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      {list}
    </>
  );
}

function NoticeIcon({ notice }: { notice: TeamNotice }) {
  const Icon = notice.kind === "locked" ? LockIcon : TriangleAlertIcon;
  return <Icon aria-hidden className={cn("size-4 shrink-0", ICON_TONE[notice.tone])} />;
}

function CompleteLink({ href }: { href: string }) {
  const t = useTranslations("TeamNotices");
  return (
    <Button asChild size="xs" variant="outline">
      <Link href={href}>{t("complete")}</Link>
    </Button>
  );
}

/** What a notice says, as one sentence. */
function useNoticeText() {
  const t = useTranslations("TeamNotices");
  const period = useTranslations("PlannedPeriod");
  const format = useFormatter();
  const { euros } = useSummaryFormat();

  return (notice: TeamNotice): string => {
    switch (notice.kind) {
      case "missingRate":
        return t(notice.sellRates ? "missingRateAndSellRate" : "missingRate", {
          categories: format.list(notice.categories, { type: "conjunction" }),
          count: notice.categories.length,
        });
      case "missingPrice":
        return t("missingPrice");
      case "missingPeriod":
        return t("missingPeriod");
      case "budgetCapExceeded":
        return t("budgetCapExceeded", {
          revenue: euros(notice.revenueCents),
          cap: euros(notice.budgetCapCents),
        });
      case "overAllocation":
        return t("overAllocation", {
          person: notice.people[0] ?? "",
          others: notice.people.length - 1,
          weeks: notice.weeks,
        });
      case "outsidePeriod":
        return t("outsidePeriod", { count: notice.count });
      case "uncoveredPeriod":
        return t("sentence", {
          text: period("uncovered", {
            side: notice.startsLate === null ? "end" : notice.endsEarly === null ? "start" : "both",
            start: notice.startsLate ?? 0,
            end: notice.endsEarly ?? 0,
          }),
        });
      case "locked":
        return t(`locked.${notice.reason}`);
    }
  };
}
