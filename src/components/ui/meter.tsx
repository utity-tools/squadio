import { cn } from "@/lib/utils";

/**
 * A percentage as a thin bar, in blues and never as a warning: past 100 % it is full, in the brand's
 * solid. Only for the eye: the figure beside it says the same, so a screen reader hears it once.
 */
export function Meter({ percent, className }: { percent: number; className?: string }) {
  const over = percent > 100;
  return (
    <span
      aria-hidden="true"
      data-slot="meter"
      className={cn("block h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <span
        data-slot="occupancy-bar"
        data-over={over || undefined}
        className={cn("block h-full rounded-full", over ? "bg-brand-solid" : "bg-brand/45")}
        style={{ width: `${Math.min(percent, 100)}%` }}
      />
    </span>
  );
}
