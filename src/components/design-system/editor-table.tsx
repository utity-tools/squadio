"use client";

import { cn } from "@/lib/utils";
import {
  ChevronDownIcon,
  EllipsisIcon,
  TriangleAlertIcon,
  UserIcon,
  UserRoundSearchIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Doc } from "./doc";
import { type Figures, useFigures } from "./figures";

const useSay = () => useTranslations("DesignSystem.samples.editorTable");
type Say = ReturnType<typeof useSay>;

// ---------------------------------------------------------------- team table

type MemberRow = {
  role: string;
  who: string | null;
  category: string;
  level: number;
  share: number;
  dates: string;
  hours: string;
  flag?: string;
  reports?: boolean;
};

const teamOf = (t: Say, f: Figures): readonly MemberRow[] => [
  {
    role: "Project manager",
    who: "Lucía Ferrer",
    category: "Project Manager",
    level: 0,
    share: 50,
    dates: t("theWholeProject"),
    hours: f.hours(900),
    reports: true,
  },
  {
    role: "Tech lead",
    who: "Marc Oliva",
    category: "Senior Developer",
    level: 1,
    share: 100,
    dates: t("theWholeProject"),
    hours: f.hours(1800),
    flag: t("overAllocationFor2Weeks"),
    reports: true,
  },
  {
    role: "Frontend",
    who: "Inés Prado",
    category: "Frontend Developer",
    level: 2,
    share: 60,
    dates: t("oneMar30Jun"),
    hours: f.hours(360),
  },
  {
    role: "DevOps",
    who: null,
    category: "DevOps Engineer",
    level: 1,
    share: 50,
    dates: t("theWholeProject"),
    hours: f.hours(900),
    flag: t("theCostIsMissing"),
  },
];

const TEAM_GRID =
  "@3xl:grid @3xl:grid-cols-[minmax(0,1fr)_7rem_9rem_7rem_2.5rem] @3xl:items-center @3xl:gap-4";

function RowMenu({ name }: { name: string }) {
  const t = useSay();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={t("actionsOf", { name })}>
          <EllipsisIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem>{t("edit")}</DropdownMenuItem>
        <DropdownMenuItem>{t("addAReport")}</DropdownMenuItem>
        <DropdownMenuItem>{t("moveTo")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">{t("removeFromTheTeam")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TeamScreen() {
  const t = useSay();
  const f = useFigures();
  const [closed, setClosed] = useState<readonly string[]>([]);
  // A row hides while any row above it in its branch is closed.
  const team = teamOf(t, f);
  const rows = team.filter((row, index) => {
    let level = row.level;
    for (let up = index - 1; up >= 0 && level > 0; up--) {
      const above = team[up];
      if (!above || above.level >= level) continue;
      if (closed.includes(above.role)) return false;
      level = above.level;
    }
    return true;
  });
  return (
    <Doc id="team-table">
      <div className="@container overflow-hidden rounded-lg border bg-card">
        <div
          aria-hidden
          className={cn(
            TEAM_GRID,
            "border-b bg-muted px-4 py-2 text-small font-medium text-muted-foreground @max-3xl:hidden",
          )}
        >
          <span>{t("team")}</span>
          <span className="text-end">{t("allocation")}</span>
          <span>{t("dates")}</span>
          <span className="text-end">{t("hours")}</span>
          <span />
        </div>
        <ul className="divide-y">
          {rows.map(({ role, who, category, level, share, dates, hours, flag, reports }) => {
            const Icon = who ? UserIcon : UserRoundSearchIcon;
            return (
              <li
                key={role}
                className={cn(
                  TEAM_GRID,
                  "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-subtle",
                )}
              >
                <div
                  className="flex min-w-0 items-start gap-2 @max-3xl:w-full"
                  style={{ paddingInlineStart: `${level * 1.5}rem` }}
                >
                  {reports ? (
                    <button
                      type="button"
                      aria-expanded={!closed.includes(role)}
                      aria-label={t("reportsOf", { role })}
                      onClick={() =>
                        setClosed(
                          closed.includes(role)
                            ? closed.filter((name) => name !== role)
                            : [...closed, role],
                        )
                      }
                      className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-muted pointer-coarse:size-11"
                    >
                      <ChevronDownIcon
                        aria-hidden
                        className={cn(
                          "size-4 transition-transform",
                          closed.includes(role) && "-rotate-90",
                        )}
                      />
                    </button>
                  ) : (
                    <span aria-hidden className="size-6 shrink-0 pointer-coarse:size-11" />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-body font-semibold">{role}</span>
                    <span className="flex items-center gap-1.5 text-small text-muted-foreground">
                      <Icon aria-hidden className="size-4 shrink-0" />
                      <span className="min-w-0">
                        {who ?? t("openRole")} · {category}
                      </span>
                    </span>
                    {flag && (
                      <span className="flex items-center gap-1.5 text-small text-status-warn-text">
                        <TriangleAlertIcon aria-hidden className="size-4 shrink-0" />
                        {flag}
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-small tabular-nums @max-3xl:ps-8 @3xl:text-end">
                  <span className="sr-only">{t("allocation")}: </span>
                  {f.percent(share)}
                </span>
                <span className="text-small text-muted-foreground">
                  <span className="sr-only">{t("dates")}: </span>
                  {dates}
                </span>
                <span className="text-small font-semibold whitespace-nowrap tabular-nums @3xl:text-end">
                  <span className="sr-only">{t("hours")}: </span>
                  {hours}
                </span>
                <span className="@max-3xl:ms-auto">
                  <RowMenu name={role} />
                </span>
              </li>
            );
          })}
        </ul>
        <div
          className={cn(
            TEAM_GRID,
            "flex flex-wrap justify-between gap-x-4 border-t bg-muted px-4 py-3 text-small font-semibold",
          )}
        >
          <span>{t("threePeople1OpenRole")}</span>
          <span className="@max-3xl:hidden" />
          <span className="@max-3xl:hidden" />
          <span className="whitespace-nowrap tabular-nums @3xl:text-end">{f.hours(3960)}</span>
          <span className="@max-3xl:hidden" />
        </div>
      </div>
    </Doc>
  );
}
