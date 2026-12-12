"use client";

import { PencilIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, useId, useState, useTransition } from "react";

import type { SavePersonState } from "@/app/[locale]/(app)/people/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/choice";
import { Field, controlClassName } from "@/components/ui/field";
import { FormPanel, FormSheetContent } from "@/components/ui/form-layout";
import { Select } from "@/components/ui/select";
import { Sheet, SheetClose, SheetTrigger } from "@/components/ui/sheet";
import { UnitInput } from "@/components/ui/unit-input";
import { answered } from "@/lib/actions/answered";
import { MAX_PERSON_TEXT, type Person, personFormValues } from "@/lib/people/person-form";
import { type HeadcountPerson, activePeopleAfterSaving } from "@/lib/rates/small-categories";

const focusOnMount = (node: HTMLInputElement | null) => node?.focus();

export type SavePersonAction = (
  previous: SavePersonState,
  form: FormData,
) => Promise<SavePersonState>;

const INITIAL: SavePersonState = { saved: null, error: null, errors: {} };
const FAILED: SavePersonState = { saved: null, error: "failed", errors: {} };

/** What rate access lets the form tell: which categories lack a rate, and who rule j counts. */
export type PersonSheetRates = {
  pending: readonly string[];
  headcount: readonly HeadcountPerson[];
};

type PersonSheetProps = {
  action: SavePersonAction;
  /** The organization's categories, by name. */
  categories: readonly { id: string; name: string }[];
  /** Null without rate access: then neither rule j nor pending categories are shown. */
  rates: PersonSheetRates | null;
  /** Config's weekly hours, which a new person starts with. */
  defaultWeeklyHours: number;
  /** The person to edit; none to add one. */
  person?: Person;
  /** Told the name of the person once they are saved, for the page to say it. */
  onSaved?: (name: string) => void;
};

/**
 * «Añadir persona», or a row's «Editar» (board 07): a side sheet with the person's name, category,
 * weekly hours, area and whether they are active, never a salary. It closes once the Server Action
 * saves, or, with «Añadir otra después», starts afresh for the next person.
 */
export function PersonSheet({ person, onSaved, ...props }: PersonSheetProps) {
  const t = useTranslations("People");
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {person ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("edit", { name: person.name })}
            title={t("edit", { name: person.name })}
          >
            <PencilIcon aria-hidden />
          </Button>
        ) : (
          <Button>{t("form.add")}</Button>
        )}
      </SheetTrigger>
      <FormSheetContent closeLabel={t("form.close")}>
        <PersonFormBody
          {...props}
          person={person}
          onSaved={(name) => {
            setOpen(false);
            onSaved?.(name);
          }}
        />
      </FormSheetContent>
    </Sheet>
  );
}

const TEXT = controlClassName();

type PersonFormBodyProps = Omit<PersonSheetProps, "onSaved"> & {
  /** Told once a save closes the sheet; with «Añadir otra después» the sheet says it itself. */
  onSaved: (name: string) => void;
};

function PersonFormBody({
  action,
  categories,
  rates,
  defaultWeeklyHours,
  person,
  onSaved,
}: PersonFormBodyProps) {
  const t = useTranslations("People.form");
  const tPeople = useTranslations("People");
  const locale = useLocale();
  const values = personFormValues(
    person ?? null,
    defaultWeeklyHours,
    locale === "en" ? "en" : "es",
  );
  const [state, setState] = useState(INITIAL);
  const [pending, startTransition] = useTransition();
  // Rule j's warning follows what is chosen, before saving.
  const [categoryId, setCategoryId] = useState(values.categoryId);
  const [active, setActive] = useState(values.active);
  const [another, setAnother] = useState(false);
  // Each saved person, with «Añadir otra después», starts the fields afresh.
  const [round, setRound] = useState(0);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const activeId = useId();
  const { errors } = state;

  function submit(event: FormEvent<HTMLFormElement>) {
    if (pending) return;
    // Not the form's `action`: React would reset the fields after it, losing what was typed.
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const next = await answered(action, () => FAILED)(state, data);
      if (next.saved === null) {
        setState(next);
        return;
      }
      if (!person && another) {
        // The next person is likely of the same category: only the other fields start afresh.
        // The sheet's own status line announces it, so the page's does not repeat it.
        setState(INITIAL);
        setActive(values.active);
        setRound((count) => count + 1);
        setLastSaved(next.saved);
        return;
      }
      onSaved(next.saved);
    });
  }

  const category = categories.find((option) => option.id === categoryId);
  const activePeople =
    rates && category
      ? activePeopleAfterSaving(rates.headcount, {
          id: person?.id ?? null,
          categoryId: category.id,
          active,
        })
      : 0;
  const small = category && (activePeople === 1 || activePeople === 2);
  const categoryPending = category && rates?.pending.includes(category.id);

  const hoursError =
    errors.weeklyHours && t(errors.weeklyHours === "blank" ? "errors.blank" : "errors.hours");
  const categoryError =
    errors.categoryId && t(errors.categoryId === "blank" ? "errors.blank" : "errors.category");

  return (
    <FormPanel
      title={t(person ? "titleEdit" : "titleAdd")}
      description={t("description")}
      onSubmit={submit}
      footer={
        <>
          {!person && (
            <label className="flex flex-1 items-center gap-2 text-body pointer-coarse:min-h-11">
              <Checkbox checked={another} onChange={(event) => setAnother(event.target.checked)} />
              {t("another")}
            </label>
          )}
          <SheetClose asChild>
            <Button type="button" variant="outline">
              {t("cancel")}
            </Button>
          </SheetClose>
          {/* Marked unavailable rather than disabled while it works, so it keeps the focus. */}
          <Button type="submit" aria-disabled={pending} className="aria-disabled:opacity-50">
            {t(pending ? "submitting" : "submit")}
          </Button>
        </>
      }
    >
      {person && <input type="hidden" name="personId" value={person.id} />}
      <div key={round} className="flex flex-col gap-4">
        <Field label={t("name")} error={errors.name && t(`errors.${errors.name}`)}>
          {(control) => (
            <input
              {...control}
              // After a save with «Añadir otra después» the fields are new ones: the name takes the
              // focus as it reaches the document, whenever the transition commits.
              ref={round > 0 ? focusOnMount : undefined}
              name="name"
              defaultValue={values.name}
              required
              maxLength={MAX_PERSON_TEXT}
              autoComplete="off"
              className={TEXT}
            />
          )}
        </Field>

        <Field label={t("category")} error={categoryError}>
          {(control) => (
            <Select
              {...control}
              name="categoryId"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              required
            >
              <option value="" disabled>
                {t("chooseCategory")}
              </option>
              {categories.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t("weeklyHours")} error={hoursError}>
          {(control) => (
            // The label names the unit already.
            <UnitInput
              {...control}
              unit={t("hoursUnit")}
              name="weeklyHours"
              defaultValue={values.weeklyHours}
            />
          )}
        </Field>
        {(categoryPending || small) && (
          <div aria-live="polite" className="-mt-2 flex flex-col gap-1 text-small">
            {categoryPending && <p className="text-muted-foreground">{t("pending")}</p>}
            {small && (
              <p className="text-status-warn-text">
                {t("small", { category: category.name, count: activePeople })}
              </p>
            )}
          </div>
        )}

        <Field label={t("area")} error={errors.area && t(`errors.${errors.area}`)} optional>
          {(control) => (
            <input
              {...control}
              name="area"
              defaultValue={values.area}
              maxLength={MAX_PERSON_TEXT}
              placeholder={t("areaPlaceholder")}
              autoComplete="off"
              className={TEXT}
            />
          )}
        </Field>

        {/* The whole row ticks it; the words under its name only describe it. */}
        <label className="flex items-start gap-2 pointer-coarse:min-h-11">
          <Checkbox
            aria-labelledby={`${activeId}-label`}
            name="active"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            aria-describedby={`${activeId}-help`}
            className="mt-0.5"
          />
          <span className="flex flex-col gap-0.5">
            <span id={`${activeId}-label`} className="text-body font-medium">
              {t("active")}
            </span>
            <span id={`${activeId}-help`} className="text-small text-muted-foreground">
              {t("activeHelp")}
            </span>
          </span>
        </label>

        {state.error && (
          <p role="alert" className="text-small text-status-bad-text">
            {t(`errors.${state.error}`)}
          </p>
        )}
        {!person && (
          <p role="status" className="text-small text-status-ok-text empty:hidden">
            {lastSaved && tPeople("saved", { name: lastSaved })}
          </p>
        )}
      </div>
    </FormPanel>
  );
}
