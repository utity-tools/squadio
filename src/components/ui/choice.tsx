import { CheckIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

// The system's own box and dot, the same on every device. They are drawn over the native control,
// which keeps the keyboard, the label and the form. `className` places them.

const BOX =
  "peer size-4 appearance-none border border-input bg-background transition-colors duration-(--duration-fast) ease-snappy checked:border-brand-solid checked:bg-brand-solid disabled:cursor-not-allowed disabled:border-input disabled:bg-muted motion-reduce:transition-none aria-invalid:border-status-bad";
const PLACE = "relative inline-grid shrink-0 place-items-center";

export function Checkbox({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return (
    <span className={cn(PLACE, className)}>
      <input type="checkbox" {...props} className={cn(BOX, "rounded-[0.25rem]")} />
      <CheckIcon
        aria-hidden
        strokeWidth={3}
        className="pointer-events-none absolute hidden size-3 text-brand-solid-foreground peer-checked:block peer-disabled:text-muted-foreground"
      />
    </span>
  );
}

export function Radio({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return (
    <span className={cn(PLACE, className)}>
      <input type="radio" {...props} className={cn(BOX, "rounded-full")} />
      {/* In a high-contrast theme the browser drops backgrounds: the dot keeps the text's colour. */}
      <span
        aria-hidden
        className="pointer-events-none absolute hidden size-1.5 rounded-full bg-brand-solid-foreground peer-checked:block peer-disabled:bg-muted-foreground forced-colors:bg-[CanvasText] forced-colors:forced-color-adjust-none"
      />
    </span>
  );
}
