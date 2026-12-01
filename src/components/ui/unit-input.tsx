import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { controlClassName } from "./field";

type UnitInputProps = Omit<ComponentProps<"input">, "type"> & {
  /** What the figure is in: «€», «%», «€/h». The label names it too, so it is not read twice. */
  unit: string;
};

/** A figure's field, with its unit in a box at its end. */
export function UnitInput({ unit, className, ...props }: UnitInputProps) {
  return (
    <span className="relative">
      <input
        inputMode="decimal"
        autoComplete="off"
        {...props}
        className={cn(controlClassName({ numeric: true }), "pe-16", className)}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-px end-px flex w-14 items-center justify-center rounded-e-md border-s border-input bg-subtle text-small text-muted-foreground"
      >
        {unit}
      </span>
    </span>
  );
}
