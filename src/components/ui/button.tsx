import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Slot } from "radix-ui";

// 44 px under a finger. In the classes, not by `data-slot`: a dialog's or a menu's trigger changes
// that attribute, and a link with a button's look has none.
const TOUCH = "pointer-coarse:min-h-11 pointer-coarse:min-w-11";

const buttonVariants = cva(
  // ADR 0014: 36 px, radius 8, a 120 ms press on the snappy curve, still for reduced motion.
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-transparent text-body font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-(--duration-fast) ease-snappy active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:active:scale-100 aria-invalid:border-status-bad aria-invalid:ring-status-bad/20 motion-reduce:transition-none motion-reduce:active:scale-100 dark:aria-invalid:ring-status-bad/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // The one primary action per screen, in the brand (ADR 0014). It keeps its fill while it
        // waits, so a waiting button does not look ready on hover.
        default: [
          "bg-brand-solid text-brand-solid-foreground hover:bg-brand-solid-hover aria-disabled:hover:bg-brand-solid",
          TOUCH,
        ],
        destructive: ["bg-status-bad text-status-bad-foreground hover:bg-status-bad-hover", TOUCH],
        // What cannot be undone, where it only opens the window that asks: red, but not filled.
        danger: ["border-status-bad bg-background text-status-bad-text hover:tint-bad", TOUCH],
        outline: ["border-input bg-background text-foreground hover:bg-muted", TOUCH],
        secondary: ["bg-secondary text-secondary-foreground hover:bg-secondary/80", TOUCH],
        ghost: ["text-foreground hover:bg-accent hover:text-accent-foreground", TOUCH],
        // Words in a text, not a control.
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-md px-2 text-caption has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7.5 gap-1.5 px-3 text-small has-[>svg]:px-2",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
