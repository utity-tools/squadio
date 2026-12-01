"use client";

import { useLocale, useTranslations } from "next-intl";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";

import { useSummaryFormat } from "@/components/summary/summary-format";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Radio } from "@/components/ui/choice";
import { controlClassName } from "@/components/ui/field";
import { answered } from "@/lib/actions/answered";
import { CONSULTANCY_CONFIG, CONSULTANCY_COST_CONFIG } from "@/lib/organizations/consultancy";
import { MAX_ORGANIZATION_NAME } from "@/lib/organizations/name";
import { START_WAYS, type StartWay } from "@/lib/organizations/start";
import { cn } from "@/lib/utils";

/** What the form's Server Action returns: why it did not start one, or null. */
export type StartFormState = {
  error: "blank" | "too-long" | "no-copy" | "signed-out" | "failed" | null;
};

export type StartAction = (previous: StartFormState, form: FormData) => Promise<StartFormState>;

const INITIAL: StartFormState = { error: null };

type StartOrganizationProps = {
  /** The visitor's cookie leads to a copy of the demo, which can be adopted (ADR 0012). */
  canAdopt: boolean;
  action: StartAction;
};

/**
 * Starting an organization as GitHub's «Create a new repository» (ADR 0017): its name, how to
 * start, the template's settings and one button whose words follow the choice.
 */
export function StartOrganization({ canAdopt, action }: StartOrganizationProps) {
  const t = useTranslations("Organization");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(
    answered(action, () => ({ error: "failed" })),
    INITIAL,
  );
  const [way, setWay] = useState<StartWay>("import");
  const id = useId();
  const nameId = `${id}-name`;
  const noteId = `${id}-note`;
  const waysId = `${id}-ways`;
  const nameError = state.error === "blank" || state.error === "too-long" ? state.error : null;
  const invalid = nameError !== null;
  const nameInput = useRef<HTMLInputElement>(null);
  // Every refusal of the name leads back to it, the second time too: each answer is a new state.
  useEffect(() => {
    if (state.error === "blank" || state.error === "too-long") nameInput.current?.focus();
  }, [state]);
  const help = way === "adopt" && !invalid;

  return (
    <form
      action={formAction}
      noValidate
      // Sent by hand, or React would empty the fields when the action answers with an error.
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        startTransition(() => formAction(form));
      }}
      className="@container flex w-full flex-col gap-6"
    >
      {/* The action leads on in the page's locale: it cannot read it itself. */}
      <input type="hidden" name="locale" value={locale} />
      {canAdopt && <input type="hidden" name="exampleName" value={t("exampleName")} />}
      <div className="flex max-w-md flex-col gap-1.5">
        <label htmlFor={nameId} className="text-body font-semibold">
          {t("nameLabel")}
          {way !== "adopt" && (
            <span aria-hidden className="text-status-bad-text">
              {" "}
              *
            </span>
          )}
        </label>
        <input
          ref={nameInput}
          id={nameId}
          name="name"
          required={way !== "adopt"}
          maxLength={MAX_ORGANIZATION_NAME}
          autoComplete="organization"
          placeholder={way === "adopt" ? t("exampleName") : t("start.namePlaceholder")}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid || help ? noteId : undefined}
          className={controlClassName()}
        />
        {nameError && (
          <p id={noteId} role="alert" className="text-small text-status-bad-text">
            {t(`errors.${nameError}`)}
          </p>
        )}
        {help && (
          <p id={noteId} className="text-small text-muted-foreground">
            {t("start.nameHelp", { name: t("exampleName") })}
          </p>
        )}
      </div>

      <fieldset aria-labelledby={waysId} className="border-t pt-6">
        <legend id={waysId} className="float-left mb-2.5 w-full text-body font-semibold">
          {t("start.ways")}
        </legend>
        <div className="clear-both grid gap-2 sm:grid-cols-2">
          {START_WAYS.filter((value) => value !== "adopt" || canAdopt).map((value) => (
            <WayCard
              key={value}
              way={value}
              checked={way === value}
              onChange={() => setWay(value)}
            />
          ))}
        </div>
      </fieldset>

      <TemplateValues />

      <div className="flex flex-wrap items-center gap-3 border-t pt-6">
        {/* Marked unavailable rather than disabled while it works, so it keeps the focus. */}
        <Button
          type="submit"
          aria-disabled={pending}
          className="w-full aria-disabled:opacity-50 @min-[27.25rem]:w-auto"
        >
          {t(`start.submit.${way}`)}
        </Button>
        {state.error && !invalid && (
          <p role="alert" className="text-small text-status-bad-text">
            {t(`errors.${state.error}`)}
          </p>
        )}
      </div>
    </form>
  );
}

type WayCardProps = { way: StartWay; checked: boolean; onChange: () => void };

/** One way to start, as a card to choose. */
function WayCard({ way, checked, onChange }: WayCardProps) {
  const t = useTranslations("Organization.start");
  const id = useId();
  const titleId = `${id}-title`;
  const recommendedId = `${id}-recommended`;
  const descriptionId = `${id}-description`;
  const recommended = way === "import";
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-2 rounded-lg border p-4 transition-colors duration-(--duration-fast) motion-reduce:transition-none",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
        checked ? "border-primary ring-1 ring-primary" : "hover:bg-accent",
        way === "adopt" && "sm:col-span-2",
      )}
    >
      <Radio
        name="way"
        value={way}
        checked={checked}
        onChange={onChange}
        // Named by the title alone; the rest describes it.
        aria-labelledby={titleId}
        aria-describedby={recommended ? `${recommendedId} ${descriptionId}` : descriptionId}
        className="mt-0.5 *:focus-visible:outline-none"
      />
      <span className="flex flex-col items-start gap-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span id={titleId} className="text-body font-semibold">
            {t(`${way}.title`)}
          </span>
          {recommended && (
            <Chip tone="demo" id={recommendedId}>
              {t("recommended")}
            </Chip>
          )}
        </span>
        <span id={descriptionId} className="text-small text-muted-foreground">
          {t(`${way}.description`)}
        </span>
      </span>
    </label>
  );
}

/** What every organization starts with: the Consultancy template, as the code holds it. */
function TemplateValues() {
  const t = useTranslations("Organization.start");
  const { percent } = useSummaryFormat();
  const values = [
    t("templateValues.hours", { hours: CONSULTANCY_CONFIG.netAnnualHours }),
    t("templateValues.week", { hours: CONSULTANCY_CONFIG.defaultWeeklyHours }),
    t("templateValues.overhead", { percent: percent(CONSULTANCY_COST_CONFIG.overhead) }),
    t("templateValues.buffer", { percent: percent(CONSULTANCY_COST_CONFIG.buffer) }),
    t("templateValues.margin", { percent: percent(CONSULTANCY_COST_CONFIG.targetMargin) }),
  ];
  return (
    <div className="flex flex-col gap-2 border-t pt-6">
      <p className="text-body">{t("template")}</p>
      <ul className="flex flex-wrap gap-1.5">
        {values.map((value) => (
          <li key={value} className="rounded-sm bg-muted px-2 py-0.5 text-small tabular-nums">
            {value}
          </li>
        ))}
      </ul>
    </div>
  );
}
