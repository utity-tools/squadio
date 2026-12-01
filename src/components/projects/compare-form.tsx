"use client";

import { useTranslations } from "next-intl";
import {
  type FormEvent,
  type ReactNode,
  createContext,
  useContext,
  useId,
  useRef,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/choice";
import { cn } from "@/lib/utils";

// docs/domain.md, "Comparing scenarios": the project's scenarios are marked to compare two or three
// of them. The ticks live in the scenarios and join the form through their `form` attribute, so it
// never wraps the scenarios' own buttons. What is marked is what the ticks hold: the browser may
// bring them back marked. A plain GET, and the comparison page checks the count itself.

export const PICKED = "s";
const LEAST = 2;
const MOST = 3;

const FormId = createContext("");

/** Holds one form's ticks together. Its id is the client's, unique even beside a hidden page. */
export function CompareSelection({ children }: { children: ReactNode }) {
  return <FormId value={useId()}>{children}</FormId>;
}

const ticksOf = (formId: string) => [
  ...document.querySelectorAll<HTMLInputElement>(`input[name="${PICKED}"][form="${formId}"]`),
];

function subscribe(notify: () => void) {
  document.addEventListener("change", notify);
  // Some browsers bring the marks back with no change of their own.
  window.addEventListener("pageshow", notify);
  return () => {
    document.removeEventListener("change", notify);
    window.removeEventListener("pageshow", notify);
  };
}

/** How many ticks of the form are marked: none on the server. */
function useMarked(formId: string) {
  return useSyncExternalStore(
    subscribe,
    () => ticksOf(formId).filter(({ checked }) => checked).length,
    () => 0,
  );
}

type CompareTickProps = {
  /** The scenario's id and name. */
  id: string;
  name: string;
  /** Beside the box, where nothing else names it; the label is the box's otherwise. */
  children?: ReactNode;
  className?: string;
};

/** One scenario's tick. With three marked the others wait. */
export function CompareTick({ id, name, children, className }: CompareTickProps) {
  const t = useTranslations("Comparison.pick");
  const formId = useContext(FormId);
  const tick = useRef<HTMLInputElement>(null);
  const marked = useMarked(formId);
  // Its own mark is the box's, read with the count: the two always change together.
  const on = useSyncExternalStore(
    subscribe,
    () => tick.current?.checked ?? false,
    () => false,
  );
  return (
    <label
      className={cn(
        "flex items-center has-enabled:cursor-pointer has-disabled:text-muted-foreground pointer-coarse:min-h-11",
        // A box alone grows its room without moving what is around it.
        children
          ? "gap-2"
          : "pointer-coarse:-m-3.5 pointer-coarse:size-11 pointer-coarse:justify-center",
        className,
      )}
    >
      <Checkbox
        ref={tick}
        name={PICKED}
        value={id}
        form={formId}
        disabled={marked >= MOST && !on}
        aria-label={t("label", { name })}
      />
      {children}
    </label>
  );
}

type CompareFormProps = {
  /** The comparison page's path, with its locale. */
  action: string;
  /** `?access=` of the project's page, which can only take rate access away. */
  access?: string;
};

/** What to do until one is marked; then the bar that counts them and compares. */
export function CompareForm({ action, access }: CompareFormProps) {
  const t = useTranslations("Comparison.pick");
  const formId = useContext(FormId);
  const statusId = useId();
  const marked = useMarked(formId);
  const ready = marked >= LEAST && marked <= MOST;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    // Enter in a tick sends the form too.
    if (!ready) event.preventDefault();
  };
  const unmark = () => {
    const ticks = ticksOf(formId);
    for (const tick of ticks) tick.checked = false;
    // At once: with three marked the first tick may be one of those that wait, with no focus to take.
    flushSync(() => ticks[0]?.dispatchEvent(new Event("change", { bubbles: true })));
    // The button leaves with the bar: the first tick takes the focus.
    ticks[0]?.focus();
  };

  let says = t("hint");
  if (marked >= MOST) says = t("most", { count: marked });
  else if (marked > 0) says = t("marked", { count: marked });

  return (
    <form
      id={formId}
      method="get"
      action={action}
      onSubmit={submit}
      className={cn("@container", marked > 0 && "rounded-lg border bg-subtle px-4 py-3")}
    >
      {access !== undefined && <input type="hidden" name="access" value={access} />}
      <div className="flex flex-col gap-2 @min-[27.25rem]:flex-row @min-[27.25rem]:items-center @min-[27.25rem]:gap-4">
        {/* Always there, so a reader hears it change. */}
        <p
          id={statusId}
          role="status"
          className={cn("text-small", marked > 0 ? "flex-1" : "text-muted-foreground")}
        >
          {says}
        </p>
        {marked > 0 && (
          <div className="grid grid-cols-2 gap-2 @min-[27.25rem]:flex">
            <Button type="button" variant="ghost" size="sm" onClick={unmark}>
              {t("unmark")}
            </Button>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              aria-disabled={!ready}
              aria-describedby={statusId}
              className="aria-disabled:opacity-50"
            >
              {t("submit")}
            </Button>
          </div>
        )}
      </div>
    </form>
  );
}
