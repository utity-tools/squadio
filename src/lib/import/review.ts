import {
  type ColumnMatch,
  type ImportField,
  type ImportKind,
  type MatchedRow,
  normalizeHeader,
} from "./columns";
import type { CsvRow } from "./csv";
import type { CheckedRow, ErrorCode, RowIssue, RowStatus, WarningCode } from "./issues";

// The import page's steps (boards 11 and 12): the member matches columns by hand and fixes cells
// in the review. These keep that state; the module's reading and checking stay as they are.

/** The field column `index` feeds, if any. */
export function fieldAt<K extends ImportKind>(
  columns: ColumnMatch<K>,
  index: number,
): ImportField<K> | undefined {
  const entry = Object.entries(columns).find(([, column]) => column === index);
  return entry?.[0] as ImportField<K> | undefined;
}

/**
 * Column `index` feeds `field`, or nothing with null. A field matches one column at most, so it
 * leaves the column it fed before; the field the column fed before is left unmatched.
 */
export function withColumn<K extends ImportKind>(
  columns: ColumnMatch<K>,
  index: number,
  field: ImportField<K> | null,
): ColumnMatch<K> {
  const next: ColumnMatch<K> = {};
  for (const [name, column] of Object.entries(columns) as [ImportField<K>, number][]) {
    if (column !== index && name !== field) next[name] = column;
  }
  if (field !== null) next[field] = index;
  return next;
}

/**
 * `field` reads column `index`, or none with null (M-03). A column feeds one field at most, so the
 * field that read it before is left without one.
 */
export function withField<K extends ImportKind>(
  columns: ColumnMatch<K>,
  field: ImportField<K>,
  index: number | null,
): ColumnMatch<K> {
  if (index !== null) return withColumn(columns, index, field);
  const next: ColumnMatch<K> = { ...columns };
  delete next[field];
  return next;
}

/** The file's columns, of `count`, that no field reads: they never leave the browser. */
export const unusedColumns = <K extends ImportKind>(
  count: number,
  columns: ColumnMatch<K>,
): number[] => {
  const used = new Set(Object.values(columns));
  return Array.from({ length: count }, (_, index) => index).filter((index) => !used.has(index));
};

/**
 * The file's headers as a column's choice names them: a name two columns share gets its position,
 * from 1, and a column without a name gets null, for the page to word.
 */
export function columnLabels(header: readonly string[]): (string | null)[] {
  const counts = new Map<string, number>();
  for (const name of header) {
    const key = normalizeHeader(name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return header.map((name, index) => {
    if (name.trim() === "") return null;
    return (counts.get(normalizeHeader(name)) ?? 0) > 1 ? `${name} (${index + 1})` : name;
  });
}

/** The first `count` non-empty cells of column `index`, to show what it holds. */
export const columnExamples = (rows: readonly CsvRow[], index: number, count = 2): string[] =>
  rows
    .map((row) => row.cells[index] ?? "")
    .filter((cell) => cell !== "")
    .slice(0, count);

/** The rows with one cell fixed, trimmed as the file's cells are. */
export function withCell<K extends ImportKind>(
  rows: readonly MatchedRow<K>[],
  number: number,
  field: ImportField<K>,
  value: string,
): MatchedRow<K>[] {
  return rows.map((row) =>
    row.row === number ? { ...row, cells: { ...row.cells, [field]: value.trim() } } : row,
  );
}

/**
 * What a row shows: its errors when it has some, else its warnings. A row with errors also lists
 * the template's warnings, which only matter once it can be imported.
 */
export function shownIssues<F extends string>(
  row: CheckedRow<F, unknown>,
): RowIssue<F, ErrorCode | WarningCode>[] {
  return row.errors.length > 0 ? row.errors : row.warnings;
}

/** How many rows are ready, have a warning or have an error. */
export function countByStatus(rows: readonly { status: RowStatus }[]): Record<RowStatus, number> {
  const counts: Record<RowStatus, number> = { ready: 0, warning: 0, error: 0 };
  for (const { status } of rows) counts[status] += 1;
  return counts;
}

/** The review's tabs: the rows of one status, or every row. */
export const REVIEW_TABS = ["error", "warning", "ready", "all"] as const;
export type ReviewTab = (typeof REVIEW_TABS)[number];

export const inTab = (tab: ReviewTab, status: RowStatus): boolean =>
  tab === "all" || tab === status;

/** The tab the review opens on: what stops the import, else what to notice, else every row. */
export const firstTab = (counts: Record<RowStatus, number>): ReviewTab =>
  counts.error > 0 ? "error" : counts.warning > 0 ? "warning" : "all";

/** Where an issue shows: a cell to fix, or the row when it has none in the file. */
export type IssuePlace<F extends string> = { row: number; field: F | null };

/** Every place with issues, once each, in reading order: a row's cells, then the row itself. */
export function issuePlaces<F extends string>(
  rows: readonly CheckedRow<F, unknown>[],
  fields: readonly F[],
): IssuePlace<F>[] {
  return rows.flatMap((row) => {
    const columns = new Set(shownIssues(row).map(({ column }) => column));
    const cells: (F | null)[] = fields.filter((field) => columns.has(field));
    const onRow = [...columns].some((column) => column === null || !fields.includes(column));
    return [...cells, ...(onRow ? [null] : [])].map((field) => ({ row: row.row, field }));
  });
}

/**
 * The next place with issues, or the one before, wrapping around; from none, the first or the
 * last. `from` may have no issue left, such as a cell just fixed: the walk goes on from where it was.
 */
export function issueAfter<F extends string>(
  places: readonly IssuePlace<F>[],
  fields: readonly F[],
  from: IssuePlace<F> | null,
  by: 1 | -1,
): IssuePlace<F> | null {
  const ordered = by === 1 ? places : places.toReversed();
  const first = ordered[0] ?? null;
  if (from === null) return first;
  const column = (field: F | null) => (field === null ? fields.length : fields.indexOf(field));
  const ahead = ordered.find(
    (place) => (place.row - from.row || column(place.field) - column(from.field)) * by > 0,
  );
  return ahead ?? first;
}
