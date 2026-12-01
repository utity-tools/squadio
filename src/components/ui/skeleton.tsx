import { cn } from "@/lib/utils";

/** A shape on its way. It breathes softly, and is still for who asks for less motion. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)}
      {...props}
    />
  );
}

/** A panel on its way: its frame and header are there already, and a row per thing it will hold. */
function SkeletonPanel({ rows, className }: { rows: number; className?: string }) {
  return (
    <div aria-hidden className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      <div className="flex h-14 items-center justify-between gap-4 border-b px-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-24" />
      </div>
      <div className="divide-y">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} data-slot="skeleton-row" className="flex items-center gap-4 px-4 py-3">
            <Skeleton className="size-4 shrink-0 rounded-sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-2.5 w-40 max-w-full rounded-full" />
              <Skeleton className="h-2 w-24 max-w-full rounded-full" />
            </div>
            <Skeleton className="h-5 w-16 shrink-0 rounded-sm" />
          </div>
        ))}
      </div>
    </div>
  );
}

export { Skeleton, SkeletonPanel };
