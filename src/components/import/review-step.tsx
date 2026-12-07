"use client";

import { ChevronDownIcon, ChevronUpIcon, DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs } from "radix-ui";
import { type ReactNode, type Ref, useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CheckIcon, type CheckTone } from "@/components/ui/checks";
import { DecisionBox, type DecisionTone } from "@/components/ui/decision-box";
import { controlClassName } from "@/components/ui/field";
import { LIST_HEADER, LIST_TAB, TabCount } from "@/components/ui/filter-list";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ImportField, ImportKind, MatchedRow } from "@/lib/import/columns";
import type { ErrorCode, RowIssue, RowStatus, WarningCode } from "@/lib/import/issues";
import {
  countByStatus,
  firstTab,
  inTab,
  issueAfter,
  type IssuePlace,
  issuePlaces,
  REVIEW_TABS,
  type ReviewTab,
  shownIssues,
} from "@/lib/import/review";
import { cn } from "@/lib/utils";

import { type FileCheck, isNumeric, useFieldLabel } from "./kinds";

export type FileIssue<K extends ImportKind> = RowIssue<ImportField<K>, ErrorCode | WarningCode>;

const TONES: Record<RowStatus, CheckTone> = { ready: "ok", warning: "warn", error: "bad" };
const DECISION: Record<RowStatus, DecisionTone> = {
  ready: "ready",
  warning: "attention",
  error: "blocked",
};
const INPUT = controlClassName({ numeric: true });

type ReviewStepProps<K extends ImportKind> = {
  /** Which file this is: it names the columns and says which hold numbers. */
  kind: K;
  headingRef: Ref<HTMLHeadingElement>;
  /** The matched fields, in the template's order: only they are shown. */
  fields: readonly ImportField<K>[];
  rows: readonly MatchedRow<K>[];
  check: FileCheck<K>;
  /** Words an issue as the page's language says it. */
  describe: (issue: FileIssue<K>) => string;
  onFix: (row: number, field: ImportField<K>, value: string) => void;
  onReport: () => void;
  /** What importing will do, or why it cannot yet, with the id the import button points to. */
  plan: string;
  planId: string;
  /** The import button, which the verdict holds as a merge box holds «Merge». */
  action: ReactNode;
  /** Why the server refused the rows, beside the button that sent them. */
  refusal: ReactNode;
};

/**
 * Boards 12 and 13 as a pull request's checks (ADR 0017): a verdict that holds the import, the rows
 * by status, and each row's issues as annotations under it. A marked cell is fixed in place, and
 * «Anterior» and «Siguiente» walk the issues of the rows shown.
 */
export function ReviewStep<K extends ImportKind>({
  kind,
  headingRef,
  fields,
  rows,
  check,
  describe,
  onFix,
  onReport,
  plan,
  planId,
  action,
  refusal,
}: ReviewStepProps<K>) {
  const t = useTranslations("Import.review");
  const fieldLabel = useFieldLabel(kind);
  const id = useId();
  const counts = countByStatus(check.rows);
  const checked = new Map(check.rows.map((row) => [row.row, row]));
  const statusOf = (row: number): RowStatus => checked.get(row)?.status ?? "ready";
  const rowsOf = (shown: ReviewTab) =>
    new Set(rows.filter(({ row }) => inTab(shown, statusOf(row))).map(({ row }) => row));

  const [tab, setTab] = useState<ReviewTab>(() => firstTab(counts));
  // The tab's rows as it was opened: one fixed here stays until another is chosen, so the table
  // does not move under the member's hands.
  const [kept, setKept] = useState<ReadonlySet<number>>(() => rowsOf(tab));
  // The cells fixed here: they stay inputs once right, so nothing swaps under the member's hands.
  const [edited, setEdited] = useState<ReadonlySet<string>>(() => new Set());
  // The fix Enter has just kept: where the focus goes from once the page shows it.
  const left = useRef<IssuePlace<ImportField<K>> | null>(null);
  // The last issue the focus was on: the walk goes on from it.
  const at = useRef<IssuePlace<ImportField<K>> | null>(null);

  const shown = rows.filter(({ row }) => kept.has(row) || inTab(tab, statusOf(row)));
  const places = issuePlaces(
    shown.flatMap(({ row }) => checked.get(row) ?? []),
    fields,
  );
  const placeId = ({ row, field }: IssuePlace<ImportField<K>>) => `${id}-${row}-${field ?? "row"}`;
  const worst: RowStatus = counts.error > 0 ? "error" : counts.warning > 0 ? "warning" : "ready";

  function focusPlace(place: IssuePlace<ImportField<K>> | null) {
    document.getElementById(place ? placeId(place) : `${id}-heading`)?.focus();
  }

  // After an edit: back to its cell while it has issues, else on to the next one; with none left,
  // to the step's heading, so the focus never falls to the page.
  useEffect(() => {
    const from = left.current;
    if (!from) return;
    left.current = null;
    const same = places.find(({ row, field }) => row === from.row && field === from.field);
    focusPlace(same ?? issueAfter(places, fields, from, 1));
  });

  /**
   * Keeps what the input holds, trimmed as the row keeps it, and shows it so. Only Enter moves the
   * focus: a blur has already taken it elsewhere.
   */
  function keep(
    place: IssuePlace<ImportField<K>>,
    value: string,
    input: HTMLInputElement,
    byKey: boolean,
  ) {
    if (place.field === null) return;
    const now = input.value.trim();
    input.value = now;
    if (now !== value) {
      onFix(place.row, place.field, now);
      setEdited((before) => new Set(before).add(`${place.row}:${place.field}`));
      // The page shows the fix first: the effect after it moves the focus.
      if (byKey) left.current = place;
    } else if (byKey) {
      // Nothing changed, nothing renders: on to the next issue now, unless this one has one.
      const here = places.some(({ row, field }) => row === place.row && field === place.field);
      if (!here) focusPlace(issueAfter(places, fields, place, 1));
    }
  }

  const walk = (by: 1 | -1) => {
    const place = issueAfter(places, fields, at.current, by);
    if (place) focusPlace(place);
  };

  const renderRow = (row: MatchedRow<K>) => {
    const status = statusOf(row.row);
    const tone = TONES[status];
    const result = checked.get(row.row);
    const issues = (result ? shownIssues(result) : []).map((issue, index) => ({
      issue,
      // The cell it marks: the row's shape, and a column the file does not have, mark none.
      field: issue.column !== null && fields.includes(issue.column) ? issue.column : null,
      noteId: `${id}-${row.row}-note-${index}`,
    }));
    // The row is tinted with its status, its reasons under it in the same tint.
    const marker = cn(status === "error" && "tint-bad", status === "warning" && "tint-warn");
    // The row itself takes the focus on its first annotation without a cell.
    const rowNote = issues.find(({ field }) => field === null)?.noteId;

    const cells = (
      <TableRow key={row.row} className={cn(issues.length > 0 && "[&>td]:border-b-0", marker)}>
        <TableCell className="text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <CheckIcon tone={tone} className="size-4" />
            {row.row} <span className="sr-only">{t(`statuses.${status}`)}</span>
          </span>
        </TableCell>
        {fields.map((field) => {
          const value = row.cells[field];
          const place = { row: row.row, field };
          const notes = issues.filter((issue) => issue.field === field);
          const notesId = notes.map(({ noteId }) => noteId).join(" ");
          const label = fieldLabel(field);
          const numeric = isNumeric(kind, field);
          return (
            <TableCell key={field} numeric={numeric}>
              {notes.length > 0 || edited.has(`${row.row}:${field}`) ? (
                // M-04: a marked cell is an input in its place, fixed where it is.
                <input
                  id={placeId(place)}
                  aria-label={t("fixInput", { field: label, row: row.row })}
                  aria-describedby={notesId || undefined}
                  aria-invalid={(status === "error" && notes.length > 0) || undefined}
                  defaultValue={value}
                  className={cn(INPUT, !numeric && "text-left font-sans")}
                  onFocus={() => {
                    at.current = place;
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      keep(place, value, event.currentTarget, true);
                    } else if (event.key === "Escape") {
                      // Drops what was typed since the last fix kept.
                      event.preventDefault();
                      event.currentTarget.value = value;
                    }
                  }}
                  // After Escape too: the value it put back changes nothing.
                  onBlur={(event) => keep(place, value, event.currentTarget, false)}
                />
              ) : (
                value
              )}
            </TableCell>
          );
        })}
      </TableRow>
    );
    if (issues.length === 0) return [cells];
    return [
      cells,
      <TableRow key={`${row.row}-notes`} className={marker}>
        <TableCell colSpan={fields.length + 1} className="pt-0">
          <ul role="list" className="flex flex-col gap-1 pl-6">
            {issues.map(({ issue, field, noteId }) => (
              <li
                key={noteId}
                {...(noteId === rowNote && {
                  id: placeId({ row: row.row, field: null }),
                  tabIndex: -1,
                  onFocus: () => {
                    at.current = { row: row.row, field: null };
                  },
                })}
                className={cn(
                  "flex items-start gap-2 rounded-sm text-small focus-visible:outline-2 focus-visible:outline-ring",
                  status === "error" ? "text-status-bad-text" : "text-status-warn-text",
                )}
              >
                <CheckIcon tone={tone} className="mt-0.5 size-4" />
                <span id={noteId} className="min-w-0 flex-1">
                  {issue.column !== null && (
                    <>
                      <span className="font-semibold">{fieldLabel(issue.column)}:</span>{" "}
                    </>
                  )}
                  {describe(issue)}
                  {/* An error of a column the file lacks has no cell to fix: the file needs it. */}
                  {status === "error" && issue.column !== null && field === null && (
                    <> {t("notInFile")}</>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </TableCell>
      </TableRow>,
    ];
  };

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
      <h2
        id={`${id}-heading`}
        ref={headingRef}
        tabIndex={-1}
        className="text-title font-semibold outline-none"
      >
        {t("heading")}
      </h2>
      <DecisionBox
        tone={DECISION[worst]}
        title={<span role="status">{t(`verdict.${worst}`, { count: counts[worst] })}</span>}
        detail={<span id={planId}>{plan}</span>}
        actions={
          <>
            {counts.error > 0 && (
              <Button type="button" variant="outline" onClick={onReport}>
                <DownloadIcon aria-hidden="true" />
                {t("report")}
              </Button>
            )}
            {action}
          </>
        }
      />
      {refusal}
      <Tabs.Root
        value={tab}
        onValueChange={(value) => {
          const next = REVIEW_TABS.find((known) => known === value);
          if (!next) return;
          setTab(next);
          setKept(rowsOf(next));
          at.current = null;
        }}
      >
        <div className="overflow-hidden rounded-lg border">
          <div className={LIST_HEADER}>
            <Tabs.List aria-label={t("tabs.label")} className="flex flex-wrap gap-1">
              {REVIEW_TABS.map((value) => (
                <Tabs.Trigger key={value} value={value} className={LIST_TAB}>
                  {t(`tabs.${value}`)}{" "}
                  <TabCount count={value === "all" ? rows.length : counts[value]} />
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            {places.length > 0 && (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t("previousIssue")}
                  onClick={() => walk(-1)}
                >
                  <ChevronUpIcon aria-hidden="true" />
                  {t("previous")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t("nextIssue")}
                  onClick={() => walk(1)}
                >
                  <ChevronDownIcon aria-hidden="true" />
                  {t("next")}
                </Button>
              </div>
            )}
          </div>
          {REVIEW_TABS.map((value) => (
            <Tabs.Content key={value} value={value}>
              {shown.length === 0 ? (
                <p className="px-4 py-8 text-center text-body text-muted-foreground">
                  {t(`none.${value}`)}
                </p>
              ) : (
                // Narrow windows scroll the table: the keyboard reaches the scroller, so every column.
                <div
                  role="group"
                  aria-label={t("caption")}
                  tabIndex={0}
                  className="overflow-x-auto"
                >
                  <Table className="rounded-none border-0">
                    <caption className="sr-only">{t("caption")}</caption>
                    <TableHeader>
                      <TableRow>
                        <TableHead scope="col" className="w-16">
                          {t("row")}
                        </TableHead>
                        {fields.map((field) => (
                          <TableHead key={field} scope="col" numeric={isNumeric(kind, field)}>
                            {fieldLabel(field)}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>{shown.flatMap(renderRow)}</TableBody>
                  </Table>
                </div>
              )}
            </Tabs.Content>
          ))}
        </div>
      </Tabs.Root>
      <p className="text-small text-muted-foreground">{t("note")}</p>
    </section>
  );
}
