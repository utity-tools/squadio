"use client";

import { CheckIcon, FileSpreadsheetIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type Ref, useId } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LIST_HEADER } from "@/components/ui/filter-list";
import { ListRow, ListRows } from "@/components/ui/list-rows";
import { Select } from "@/components/ui/select";
import {
  type ColumnMatch,
  fieldsOf,
  type ImportField,
  type ImportKind,
  missingFields,
} from "@/lib/import/columns";
import { columnExamples, columnLabels, unusedColumns } from "@/lib/import/review";
import { cn } from "@/lib/utils";

import { useFieldLabel } from "./kinds";
import type { LoadedFile } from "./upload-step";

type ColumnsStepProps<K extends ImportKind> = {
  /** Which file this is: it says which fields need a column. */
  kind: K;
  headingRef: Ref<HTMLHeadingElement>;
  loaded: LoadedFile;
  columns: ColumnMatch<K>;
  onMatch: (field: ImportField<K>, index: number | null) => void;
  onChangeFile: () => void;
  /** The id of the missing fields' note, which the step's button points to. */
  missingId: string;
};

/**
 * M-03: each field of Squadio takes a column of the file, with an example from it, or none. A
 * required field without one says so in its own row; the file's columns no field reads are named
 * under the fields, and never leave the browser.
 */
export function ColumnsStep<K extends ImportKind>({
  kind,
  headingRef,
  loaded,
  columns,
  onMatch,
  onChangeFile,
  missingId,
}: ColumnsStepProps<K>) {
  const t = useTranslations("Import");
  const format = useFormatter();
  const id = useId();
  const label = useFieldLabel(kind);
  // Messages are keyed by the file; a generic kind would not name one.
  const messages: ImportKind = kind;
  const { file, name } = loaded;
  const fields = fieldsOf(kind);
  const required = missingFields(kind, {});
  const missing = missingFields(kind, columns);
  const absent = fields.filter((field) => columns[field] === undefined && !missing.includes(field));
  const labels = columnLabels(file.header).map(
    (text, index) => text ?? t("columns.unnamed", { number: index + 1 }),
  );
  const unused = unusedColumns(file.header.length, columns);
  const list = (shown: readonly string[]) => format.list(shown, { type: "conjunction" });

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
      <h2
        id={`${id}-heading`}
        ref={headingRef}
        tabIndex={-1}
        className="text-title font-semibold outline-none"
      >
        {t("columns.heading")}
      </h2>
      {/* The file and its fields in one bordered box, the file's line as its header. */}
      <div className="@container overflow-hidden rounded-lg border">
        <div className={LIST_HEADER}>
          <p className="flex min-w-0 items-center gap-2 px-2 text-small">
            <FileSpreadsheetIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span className="truncate font-semibold">{name}</span>
            <span className="text-muted-foreground">
              ·{" "}
              {t("upload.fileMeta", {
                rows: file.rows.length,
                columns: file.header.length,
                separator: file.separator,
              })}
            </span>
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={onChangeFile}>
            {t("columns.change")}
          </Button>
        </div>
        <ListRows>
          {fields.map((field) => {
            const index = columns[field];
            const isRequired = required.includes(field);
            const isMissing = missing.includes(field);
            const hintId = `${id}-${field}-hint`;
            const example =
              index === undefined ? undefined : columnExamples(file.rows, index, 1)[0];
            return (
              <ListRow
                key={field}
                className="grid items-center gap-x-4 gap-y-2 @2xl:grid-cols-[12rem_14rem_minmax(0,1fr)]"
              >
                <span className="text-body font-semibold">
                  {label(field)}{" "}
                  {!isRequired && (
                    <span className="text-small font-normal text-muted-foreground">
                      {t("columns.optional")}
                    </span>
                  )}
                </span>
                <Select
                  aria-label={t("columns.columnFor", { field: label(field) })}
                  aria-describedby={hintId}
                  aria-invalid={isMissing || undefined}
                  value={index === undefined ? "" : String(index)}
                  onChange={(event) =>
                    onMatch(field, event.target.value === "" ? null : Number(event.target.value))
                  }
                >
                  <option value="">{t("columns.noColumn")}</option>
                  {labels.map((text, column) => (
                    // The header's position is its identity: two columns may share a name.
                    <option key={column} value={column}>
                      {text}
                    </option>
                  ))}
                </Select>
                <span
                  id={hintId}
                  className={cn(
                    "text-small @2xl:truncate",
                    isMissing ? "text-status-bad-text" : "text-muted-foreground",
                  )}
                >
                  {isMissing
                    ? t("columns.required")
                    : index === undefined
                      ? t("columns.notImported")
                      : example === undefined
                        ? t("columns.emptyColumn")
                        : t("columns.example", { sample: example })}
                </span>
              </ListRow>
            );
          })}
        </ListRows>
      </div>
      <div role="status">
        {missing.length > 0 ? (
          <Alert tone="warn" id={missingId}>
            {t("columns.missing", { fields: list(missing.map(label)), count: missing.length })}
          </Alert>
        ) : (
          <p className="flex items-start gap-2 rounded-lg bg-muted px-4 py-3 text-small">
            <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-ok-text" />
            <span>
              {t("columns.ready", { fields: list(required.map(label)) })}
              {absent.length > 0 && (
                <> {t(`kinds.${messages}.absent`, { fields: list(absent.map(label)) })}</>
              )}
            </span>
          </p>
        )}
      </div>
      {unused.length > 0 && (
        <p className="text-small text-muted-foreground">
          {t("columns.unused", {
            count: unused.length,
            columns: list(unused.map((column) => labels[column] ?? "")),
          })}
        </p>
      )}
    </section>
  );
}
