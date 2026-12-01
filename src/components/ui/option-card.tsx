import { type ComponentProps, type ReactNode, useId } from "react";

import { cn } from "@/lib/utils";

import { Radio } from "./choice";

type OptionCardProps = Omit<ComponentProps<typeof Radio>, "className"> & {
  label: ReactNode;
  hint: ReactNode;
};

/** One option as a card: the whole card picks it, and the radio shows it. */
export function OptionCard({ label, hint, ...radio }: OptionCardProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors duration-(--duration-fast) motion-reduce:transition-none",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
        radio.checked ? "border-brand-solid" : "hover:bg-subtle",
      )}
    >
      <Radio
        {...radio}
        // Named by the label alone; the hint describes it.
        aria-labelledby={labelId}
        aria-describedby={hintId}
        className="mt-1 *:focus-visible:outline-none"
      />
      <span className="flex min-w-0 flex-col">
        <span id={labelId} className="text-body font-semibold">
          {label}
        </span>
        <span id={hintId} className="text-small text-muted-foreground">
          {hint}
        </span>
      </span>
    </label>
  );
}
