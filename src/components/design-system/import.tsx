"use client";

import { controlClassName } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { CheckIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { Select } from "@/components/ui/select";
import { DropBox } from "@/components/import/drop-box";
import { ImportPosition, ImportRail } from "@/components/import/import-rail";
import { MAX_IMPORT_ROWS } from "@/lib/import/csv";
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

/** The app's rail, the people file at its columns after the categories, and its phone line. */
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
          <div className="w-72">
            <ImportPosition kind="people" step="columns" />
          </div>
        </Sample>
      </div>
    </Doc>
  );
}

export function Columns() {
  const t = useSay();
  return (
    <Doc id="map-columns">
      <div className="@container overflow-hidden rounded-lg border">
        {(
          [
            [t("name"), true, t("headerName"), "Marc Oliva"],
            [t("category"), true, t("headerRole"), "Senior Developer"],
            [t("weeklyHours"), true, "", ""],
            [t("area"), false, t("headerArea"), t("platform")],
          ] as const
        ).map(([field, required, column, sample]) => {
          const missing = required && column === "";
          return (
            <div
              key={field}
              className="grid items-center gap-x-4 gap-y-2 border-b px-4 py-3 last:border-b-0 @2xl:grid-cols-[10rem_14rem_minmax(0,1fr)]"
            >
              <span className="text-body font-semibold">
                {field}{" "}
                {!required && (
                  <span className="text-small font-normal text-muted-foreground">
                    {t("optional")}
                  </span>
                )}
              </span>
              <Select
                aria-label={t("columnFor", { field })}
                defaultValue={column}
                aria-invalid={missing || undefined}
              >
                <option value="">{t("noColumn")}</option>
                {[t("headerName"), t("headerRole"), t("headerHours"), t("headerArea")].map(
                  (name) => (
                    <option key={name}>{name}</option>
                  ),
                )}
              </Select>
              <span
                className={cn(
                  "truncate text-small",
                  missing ? "text-status-bad-text" : "text-muted-foreground",
                )}
              >
                {missing ? t("chooseAColumnItIs") : t("example", { sample })}
              </span>
            </div>
          );
        })}
      </div>
    </Doc>
  );
}

const RAW = [
  ["Marc Oliva", "Senior Developer", "40"],
  ["Inés Prado", "Frontend Developer", "400"],
  ["Pau Vidal", "Junior Developer", "40"],
] as const;

export function Fix() {
  const t = useSay();
  const [hours, setHours] = useState("400");
  const bad = !(Number(hours) > 0 && Number(hours) <= 168);
  return (
    <Doc id="fix">
      <DecisionBox
        tone={bad ? "blocked" : "ready"}
        title={bad ? t("oneErrorIn3Rows") : t("threePeopleReady")}
        detail={bad ? t("nothingIsImportedUntilIt") : t("allOfThemAreImported")}
        actions={
          bad ? (
            <Button size="sm" variant="outline">
              {t("downloadReport")}
            </Button>
          ) : (
            <Button size="sm">{t("import3People")}</Button>
          )
        }
      />
      <div className="@container overflow-hidden rounded-lg border">
        <div>
          <div
            aria-hidden
            className="grid grid-cols-[1rem_minmax(0,1fr)_7rem] gap-4 bg-muted px-4 py-2 text-small font-medium text-muted-foreground @2xl:grid-cols-[1rem_minmax(0,1fr)_minmax(0,1fr)_7rem]"
          >
            <span />
            <span>{t("name")}</span>
            <span className="@max-2xl:hidden">{t("category")}</span>
            <span className="px-3 text-end">{t("weeklyHours")}</span>
          </div>
          {RAW.map(([name, category, value], index) => {
            const edit = index === 1;
            const wrong = edit && bad;
            return (
              <div key={name} className={cn("border-t px-4 py-2", wrong && "tint-bad")}>
                <div className="grid min-h-9 grid-cols-[1rem_minmax(0,1fr)_7rem] items-center gap-4 text-small @2xl:grid-cols-[1rem_minmax(0,1fr)_minmax(0,1fr)_7rem]">
                  {wrong ? (
                    <XIcon
                      role="img"
                      aria-label={t("error")}
                      className="size-4 text-status-bad-text"
                    />
                  ) : (
                    <CheckIcon
                      role="img"
                      aria-label={t("correct")}
                      className="size-4 text-status-ok-text"
                    />
                  )}
                  <span>
                    {name}
                    <span className="block text-muted-foreground @2xl:hidden">{category}</span>
                  </span>
                  <span className="@max-2xl:hidden">{category}</span>
                  {edit ? (
                    <input
                      aria-label={t("weeklyHoursOf", { name })}
                      aria-invalid={wrong || undefined}
                      inputMode="decimal"
                      value={hours}
                      onChange={(event) => setHours(event.target.value)}
                      className={controlClassName({ numeric: true })}
                    />
                  ) : (
                    <span className="px-3 text-end tabular-nums">
                      <span className="sr-only">{t("weeklyHours")}: </span>
                      {value}
                    </span>
                  )}
                </div>
                {edit && (
                  <p role="status" className="min-h-6 ps-8 text-small text-status-bad-text">
                    {wrong && t("enterMoreThan0And")}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Doc>
  );
}
