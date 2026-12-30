"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { ColumnsStep } from "@/components/import/columns-step";
import { DropBox } from "@/components/import/drop-box";
import { Primary } from "@/components/import/import-file";
import { ImportRail } from "@/components/import/import-rail";
import { ReviewStep } from "@/components/import/review-step";
import { type MatchedRow, matchColumns } from "@/lib/import/columns";
import { MAX_IMPORT_ROWS, readCsv } from "@/lib/import/csv";
import { checkPeopleRows } from "@/lib/import/people";
import { countByStatus, withCell, withField } from "@/lib/import/review";
import { Doc, Sample } from "./doc";

const useSay = () => useTranslations("DesignSystem.samples.import");

// ---------------------------------------------------------------- import

/** The app's drop box in its four states, with the app's own words. */
export function Upload() {
  const t = useSay();
  const say = useTranslations("Import");
  const boxes = [
    [
      "idle",
      t("empty"),
      say("kinds.people.drop"),
      say("upload.limits", { rows: MAX_IMPORT_ROWS }),
      say("upload.choose"),
    ],
    ["over", t("dragging"), say("upload.dropHere"), say("upload.readHere"), say("upload.choose")],
    [
      "ready",
      t("ready"),
      t("peopleFile"),
      say("upload.fileMeta", { rows: 14, columns: 4, separator: ";" }),
      say("columns.change"),
    ],
    [
      "bad",
      t("rejected"),
      say("upload.refused", { file: t("peopleSheet") }),
      say("upload.refusals.encoding"),
      say("upload.chooseAnother"),
    ],
  ] as const;
  return (
    <Doc id="upload">
      <div className="grid gap-4 sm:grid-cols-2">
        {boxes.map(([state, name, title, detail, action]) => (
          <Sample key={state} name={name}>
            <DropBox state={state} title={title} detail={detail} action={action} />
          </Sample>
        ))}
      </div>
    </Doc>
  );
}

/** The app's progress, the people file at its columns after the categories, narrow and wide. */
export function Progress() {
  const t = useSay();
  return (
    <Doc id="import-steps">
      <div className="flex flex-wrap gap-8">
        <Sample name={t("rail")}>
          <div className="w-60">
            <ImportRail kind="people" step="columns" previousDone />
          </div>
        </Sample>
        <Sample name={t("phone")}>
          <div className="w-[21.4375rem] max-w-full">
            <ImportRail kind="people" step="columns" previousDone />
          </div>
        </Sample>
      </div>
    </Doc>
  );
}

/** The app's column step on a people file whose «puesto» names no field: its category waits. */
export function Columns() {
  const t = useSay();
  const header = [t("headerName"), t("headerRole"), t("headerHours"), t("headerArea")];
  const read = readCsv(
    [header, ["Marc Oliva", "Senior Developer", "40", t("platform")]]
      .map((line) => line.join(";"))
      .join("\n"),
  );
  const [columns, setColumns] = useState(() => matchColumns("people", header).columns);
  const heading = useRef<HTMLHeadingElement>(null);
  const missingId = useId();
  return (
    <Doc id="map-columns">
      {read.ok && (
        <ColumnsStep
          kind="people"
          headingRef={heading}
          loaded={{ name: t("peopleFile"), file: read }}
          columns={columns}
          onMatch={(field, index) => setColumns((now) => withField(now, field, index))}
          // Here there is no file to change: the sample stays as it is.
          onChangeFile={() => {}}
          missingId={missingId}
        />
      )}
    </Doc>
  );
}

const CATEGORIES = ["Senior Developer", "Frontend Developer", "Junior Developer"].map(
  (name, index) => ({ id: `c-${index}`, name, hasRate: true }),
);

/** The app's review on three people, one with weekly hours out of range: fixed in its cell. */
export function Fix() {
  const say = useTranslations("Import");
  const locale = useLocale();
  const heading = useRef<HTMLHeadingElement>(null);
  const planId = useId();
  const [rows, setRows] = useState<MatchedRow<"people">[]>(() =>
    [
      ["Marc Oliva", "Senior Developer", "40"],
      ["Inés Prado", "Frontend Developer", "400"],
      ["Pau Vidal", "Junior Developer", "40"],
    ].map(([name = "", category = "", weeklyHours = ""], index) => ({
      row: index + 2,
      cells: { name, category, weeklyHours, area: "" },
      cellCountMatches: true,
    })),
  );
  const check = checkPeopleRows(rows, {
    people: [],
    categories: CATEGORIES,
    defaultWeeklyHours: 40,
  });
  const errors = countByStatus(check.rows).error;
  return (
    <Doc id="fix">
      <ReviewStep
        kind="people"
        headingRef={heading}
        fields={["name", "category", "weeklyHours"]}
        rows={rows}
        check={check}
        describe={(issue) =>
          // People's issues need none of the template's amounts.
          say(`issues.${issue.code}`, {
            locale,
            column: issue.column ?? "",
            earlierRow: issue.earlierRow ?? 0,
            percent: "",
            amount: "",
            subject: issue.column === "name" ? "person" : "category",
          })
        }
        onFix={(row, field, value) => setRows((now) => withCell(now, row, field, value))}
        // Here there is no file to report on: the sample stays as it is.
        onReport={() => {}}
        planId={planId}
        plan={
          check.ok
            ? say("kinds.people.plan", {
                creates: check.creates,
                updates: check.updates,
                newCategories: check.newCategories.length,
              })
            : say("review.blocked", { count: errors })
        }
        action={
          <Primary unavailable={!check.ok} reason={planId} onPress={() => {}}>
            {say("kinds.people.import", { count: rows.length })}
          </Primary>
        }
        refusal={null}
      />
    </Doc>
  );
}
