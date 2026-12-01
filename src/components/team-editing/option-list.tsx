import { type ReactNode, useId } from "react";

import { Radio } from "@/components/ui/choice";
import { cn } from "@/lib/utils";

export type Option<Value extends string> = {
  value: Value;
  label: string;
  /** At the row's end, or below the label in a phone's width. It never wraps. */
  detail?: string;
  /** The radio's name, which says the group too. */
  name: string;
};

type OptionListProps<Value extends string> = {
  id: string;
  legend: string;
  groups: readonly { label: string; options: readonly Option<Value>[] }[];
  value: Value | "";
  onChange: (value: Value) => void;
  problem: ReactNode;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/**
 * A long choice as rows in groups, one radio each, which scrolls on its own so that what follows
 * stays near. The whole row picks it. Groups without options are left out.
 */
export function OptionList<Value extends string>({
  id,
  legend,
  groups,
  value,
  onChange,
  problem,
  ...invalid
}: OptionListProps<Value>) {
  const base = useId();
  const legendId = `${base}-legend`;
  return (
    <div data-slot="field" className="flex min-w-0 flex-col gap-1.5">
      <p id={legendId} className="text-body font-medium">
        {legend}
      </p>
      <div
        id={id}
        role="radiogroup"
        aria-labelledby={legendId}
        {...invalid}
        className="relative max-h-72 overflow-y-auto rounded-lg border border-input aria-invalid:border-status-bad"
      >
        {groups.map(({ label, options }, index) =>
          options.length === 0 ? null : (
            <div key={index} role="group" aria-labelledby={`${base}-${index}`}>
              <p
                id={`${base}-${index}`}
                className="border-b bg-subtle px-4 py-1.5 text-small font-medium text-muted-foreground"
              >
                {label}
              </p>
              {options.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 px-4 py-2 text-body transition-colors duration-(--duration-fast) motion-reduce:transition-none pointer-coarse:min-h-11",
                    "has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring",
                    value === option.value ? "bg-accent" : "hover:bg-subtle",
                  )}
                >
                  <Radio
                    name={base}
                    value={option.value}
                    checked={value === option.value}
                    onChange={() => onChange(option.value)}
                    aria-label={option.name}
                    className="*:focus-visible:outline-none"
                  />
                  {/* A phone's width has no room for both on a line. */}
                  <span className="flex min-w-0 flex-1 flex-col @sm:flex-row @sm:items-center @sm:gap-3">
                    <span className="min-w-0 flex-1 wrap-anywhere">{option.label}</span>
                    {option.detail && (
                      <span className="shrink-0 text-small whitespace-nowrap text-muted-foreground tabular-nums">
                        {option.detail}
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          ),
        )}
      </div>
      {problem}
    </div>
  );
}
