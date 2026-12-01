"use client";

import { controlClassName } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { CheckIcon, FileSpreadsheetIcon, TriangleAlertIcon, UploadIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { Select } from "@/components/ui/select";
import { Doc, Sample } from "./doc";

const useSay = () => useTranslations("DesignSystem.samples.import");
type Say = ReturnType<typeof useSay>;

// ---------------------------------------------------------------- import

const filesOf = (t: Say) =>
  ({
    idle: [UploadIcon, t("dragYourCsvFileHere"), t("orChooseItFromYour"), t("chooseFile")],
    over: [UploadIcon, t("dropItHere"), t("itIsReadInYour"), null],
    ready: [FileSpreadsheetIcon, t("peopleFile"), t("n14Rows2Kb"), t("changeFile")],
    bad: [TriangleAlertIcon, t("personasXlsxCouldNotBe"), t("saveItAsCsvAnd"), t("chooseAnother")],
  }) as const;

function Drop({ state }: { state: keyof ReturnType<typeof filesOf> }) {
  const t = useSay();
  const [Icon, title, detail, action] = filesOf(t)[state];
  return (
    <div
      className={cn(
        "flex h-48 flex-col items-center justify-center gap-3 rounded-lg border px-4 text-center",
        state === "idle" && "border-dashed border-input",
        state === "over" && "border-brand-solid tint-brand",
        state === "bad" && "border-status-bad/50 tint-bad",
      )}
    >
      <Icon
        aria-hidden
        className={cn("size-5", state === "bad" ? "text-status-bad-text" : "text-muted-foreground")}
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-body font-semibold">{title}</span>
        <span className="text-small text-muted-foreground">{detail}</span>
      </span>
      <span className="flex h-8 items-center">
        {action && (
          <Button size="sm" variant="outline">
            {action}
          </Button>
        )}
      </span>
    </div>
  );
}

export function Upload() {
  const t = useSay();
  return (
    <Doc id="upload">
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ["idle", t("empty")],
            ["over", t("dragging")],
            ["ready", t("ready")],
            ["bad", t("rejected")],
          ] as const
        ).map(([state, name]) => (
          <Sample key={state} name={name}>
            <Drop state={state} />
          </Sample>
        ))}
      </div>
    </Doc>
  );
}

export function Progress() {
  const t = useSay();
  const steps = [t("file"), t("columns"), t("review")];
  return (
    <Doc id="import-steps">
      <div className="flex flex-wrap gap-8">
        <Sample name={t("rail")}>
          <div className="w-60 rounded-lg border">
            {[t("categoriesAndCosts"), t("people")].map((file, at) => (
              <div key={file} className="flex flex-col gap-2 border-b p-4 last:border-b-0">
                <p className="text-body font-semibold">{file}</p>
                {steps.map((step, index) => {
                  const done = at === 0;
                  const now = at === 1 && index === 1;
                  const past = done || (at === 1 && index === 0);
                  return (
                    <span
                      key={step}
                      aria-current={now ? "step" : undefined}
                      className={cn(
                        "flex items-center gap-3 text-small",
                        now ? "font-semibold" : "text-muted-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-6 shrink-0 place-items-center rounded-full border text-caption",
                          past && "border-transparent tint-ok text-status-ok-text",
                          now && "border-brand-solid text-brand-text",
                        )}
                      >
                        {past ? (
                          <CheckIcon role="img" aria-label={t("done")} className="size-4" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      {step}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </Sample>
        <Sample name={t("phone")}>
          <p className="w-72 rounded-lg border px-4 py-3 text-small">
            <span className="text-muted-foreground">{t("peopleStep2Of3")}</span>
            <span className="block text-body font-semibold">{t("columns")}</span>
          </p>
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
