import type * as React from "react";

import { cn } from "@/lib/utils";

type ListRowsProps = React.ComponentProps<"ul"> & {
  /** `ol` where the order matters, as in steps. */
  as?: "ul" | "ol";
  /** Draws its own border, where no card or list around it does. */
  framed?: boolean;
};

/**
 * A list of rows divided by lines. Its role is written out: Tailwind removes list-style, and Safari
 * then drops the list's semantics.
 */
export function ListRows({ as = "ul", framed = false, className, ...props }: ListRowsProps) {
  // An `ol` takes what a `ul` does here; React types only their refs apart.
  const List = as as "ul";
  return (
    <List
      role="list"
      className={cn("divide-y", framed && "rounded-lg border", className)}
      {...props}
    />
  );
}

const ROW = "px-4 py-3";

/** A row of the list, with its padding: what is inside, and how it is laid out, is the caller's. */
export function ListRow({ className, ...props }: React.ComponentProps<"li">) {
  return <li className={cn(ROW, className)} {...props} />;
}

/**
 * A row laid out in columns by its own width (I-03), lit under the pointer: `className` gives the
 * columns, narrow first. It goes inside the item, since an element does not measure itself.
 */
export function RowGrid({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className="@container transition-colors duration-(--duration-fast) ease-snappy hover:bg-subtle motion-reduce:transition-none">
      <div
        data-slot="list-row"
        className={cn("grid items-center gap-x-4 gap-y-2", ROW, className)}
        {...props}
      />
    </div>
  );
}
