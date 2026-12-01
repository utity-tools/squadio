import { ChevronDownIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { controlClassName } from "./field";

/** The browser's select with a field's look and the system's arrow. `className` places it. */
export function Select({
  className,
  size = "default",
  ...props
}: Omit<ComponentProps<"select">, "size"> & {
  /** 36 px, or 32 in a toolbar. */
  size?: "default" | "sm";
}) {
  const small = size === "sm";
  return (
    <span className={cn("relative flex w-full min-w-0", className)}>
      <select
        {...props}
        className={cn(
          controlClassName(),
          "appearance-none text-ellipsis",
          small ? "h-8 ps-2 pe-7" : "pe-9",
        )}
      />
      <ChevronDownIcon
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground",
          small ? "end-2" : "end-3",
        )}
      />
    </span>
  );
}
