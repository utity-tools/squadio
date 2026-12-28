import type * as React from "react";
import { useId } from "react";

import { cn } from "@/lib/utils";

const CARD = "flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground";

/** A section of a page: bordered, radius 14, no shadow: it does not float. */
function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section data-slot="panel" className={cn(CARD, "gap-3 px-4 py-4", className)} {...props} />
  );
}

function PanelTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="panel-title" className={cn("text-heading", className)} {...props} />;
}

type CardPanelProps = Omit<React.ComponentProps<"section">, "title" | "ref"> & {
  title: React.ReactNode;
  /** At the head's end: a link, a button or a count. */
  action?: React.ReactNode;
  /** The title's level: 2 in a page, lower where another page draws the card. */
  level?: 2 | 3;
  /** Off where another page draws several, as the design system does: a plain box, no region. */
  region?: boolean;
  /** Where a tab names the card in sight: its title is only heard, and without an action no head. */
  titleHidden?: boolean;
};

/**
 * A card with a head (I-01): the head is always 3.5 rem high, its title at the start and its
 * action at the end, and the body runs to the card's edges, for rows divided by lines.
 */
function CardPanel({
  title,
  action,
  level = 2,
  region = true,
  titleHidden = false,
  className,
  children,
  ...props
}: CardPanelProps) {
  const titleId = useId();
  const Title = `h${level}` as const;
  const Box = region ? "section" : "div";
  const heading = (
    <Title
      id={titleId}
      className={titleHidden ? "sr-only" : "font-heading text-heading font-semibold"}
    >
      {title}
    </Title>
  );
  return (
    <Box
      data-slot="card-panel"
      aria-labelledby={region ? titleId : undefined}
      className={cn(CARD, "overflow-hidden", className)}
      {...props}
    >
      {titleHidden && !action ? (
        heading
      ) : (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4",
            titleHidden ? "py-1" : "min-h-14 py-2",
          )}
        >
          {heading}
          {action}
        </div>
      )}
      {children}
    </Box>
  );
}

type KpiProps = Omit<React.ComponentProps<"div">, "children"> & {
  label: React.ReactNode;
  value: React.ReactNode;
  /** The figure cannot be worked out yet: the value says why, in words, on the warning's tint. */
  pending?: boolean;
  children?: React.ReactNode;
};

/** One headline figure: its name above, the value with even digits (ADR 0017). */
function Kpi({ label, value, pending = false, className, children, ...props }: KpiProps) {
  return (
    <div
      data-slot="kpi"
      data-pending={pending || undefined}
      className={cn(
        CARD,
        "gap-1.5 px-4 py-4",
        pending && "border-dashed border-status-warn tint-warn shadow-none",
        className,
      )}
      {...props}
    >
      <p className="text-small text-muted-foreground">{label}</p>
      <p
        className={cn(
          "leading-[1.15] font-semibold",
          pending ? "font-sans text-title text-status-warn-text" : "text-page tabular-nums",
        )}
      >
        {value}
      </p>
      {children}
    </div>
  );
}

export { CardPanel, Kpi, Panel, PanelTitle };
