"use client";

import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useRef, useState } from "react";

import { ActionsMenu } from "@/components/ui/actions-menu";
import { DropdownMenuItem, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import type { ColumnChoice as Choice, ComparisonColumn } from "@/lib/comparison/compare";

import { ColumnChoice, type ColumnChoiceActions } from "./column-choice";

/** What a column needs to be chosen: its result, its project and the Server Actions. */
export type ColumnChoose = ColumnChoiceActions & { choice: Choice; projectName: string };

/**
 * A column's actions, in its ⋯ at every width (ADR 0020; ADR 0019, rule 4): «Elegir», unless it is
 * chosen or the page offers no choice, and «Abrir». A team of no one keeps «Elegir», unavailable
 * with its reason. The dialog gives the focus back to the ⋯.
 */
export function ColumnActions({
  column,
  href,
  choose,
}: {
  column: ComparisonColumn;
  /** The scenario's page. */
  href: string;
  /** Null where the page offers no choice. */
  choose: ColumnChoose | null;
}) {
  const t = useTranslations("Comparison");
  const tChoice = useTranslations("ScenarioChoice");
  const [choosing, setChoosing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const nameId = useId();
  const reasonId = useId();
  const { name } = column;
  const offered = column.chosen ? null : choose;
  const empty = column.people + column.openRoles === 0;

  return (
    <>
      <ActionsMenu label={t("actions", { name })} triggerRef={trigger}>
        {/* Whole, as the head cuts a long one; the menu's own name says it to a screen reader. */}
        <DropdownMenuLabel aria-hidden className="max-w-64 wrap-anywhere normal-case">
          {name}
        </DropdownMenuLabel>
        {offered && (
          <DropdownMenuItem
            // Focusable while it cannot act, so its reason is heard; then the menu stays.
            aria-disabled={empty || undefined}
            aria-labelledby={nameId}
            aria-describedby={empty ? reasonId : undefined}
            className="group/choose"
            onSelect={(event) => {
              if (empty) return event.preventDefault();
              setChoosing(true);
            }}
          >
            <CheckIcon aria-hidden className="group-aria-disabled/choose:opacity-60" />
            <span className="flex min-w-0 flex-col py-1">
              <span id={nameId} className="group-aria-disabled/choose:opacity-60">
                {t.rich("choose", { name, hidden })}
              </span>
              {empty && (
                <span id={reasonId} className="max-w-52 text-small text-muted-foreground">
                  {tChoice("choose.emptyTeam")}
                </span>
              )}
            </span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href={href}>
            <ArrowUpRightIcon aria-hidden />
            <span>{t.rich("open", { name, hidden })}</span>
          </Link>
        </DropdownMenuItem>
      </ActionsMenu>
      {offered && (
        <ColumnChoice
          column={column}
          {...offered}
          open={choosing}
          onOpenChange={setChoosing}
          returnFocus={() => trigger.current}
        />
      )}
    </>
  );
}

const hidden = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>;
