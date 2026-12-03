import {
  ArchiveIcon,
  BookmarkIcon,
  CircleCheckIcon,
  Link2Icon,
  type LucideIcon,
} from "lucide-react";
import { useFormatter } from "next-intl";
import type { ReactNode } from "react";

import type { RevisionLine } from "@/db/load-revisions";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// A timeline of what happened (ADR 0017): a scenario's history and a project's activity.

export type TimelineStep = {
  key: string;
  icon: LucideIcon;
  /** A milestone carries a colour: the chosen revision, where the alternative came from. */
  tone: "plain" | "chosen" | "alternative";
  text: ReactNode;
  at: Date;
  tags?: ReactNode;
  /** Under the date: a revision's figures, with rate access. */
  detail?: ReactNode;
};

const DOT = {
  plain: "bg-background text-muted-foreground ring-1 ring-border",
  chosen: "bg-brand-solid text-brand-solid-foreground",
  alternative: "bg-alt text-alt-foreground",
} as const;

const ICONS = {
  saved: BookmarkIcon,
  shared: Link2Icon,
  chosen: CircleCheckIcon,
  migrated: ArchiveIcon,
} satisfies Record<RevisionLine["reason"], LucideIcon>;

/** A revision's dot: the chosen one in the brand's colour, any other by why it was made. */
export function revisionDot({ chosen, reason }: Pick<RevisionLine, "chosen" | "reason">) {
  return chosen
    ? { icon: CircleCheckIcon, tone: "chosen" as const }
    : { icon: ICONS[reason], tone: "plain" as const };
}

/** A step's actor, in a rich message. */
export function strong(chunks: ReactNode) {
  return <span className="font-semibold text-foreground">{chunks}</span>;
}

/** A step's link, in a rich message. */
export function timelineLink(href: string, here = false) {
  return function TimelineLink(chunks: ReactNode) {
    return (
      <Link
        href={href}
        aria-current={here ? "page" : undefined}
        className="font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
      >
        {chunks}
      </Link>
    );
  };
}

/** The steps, as given, on one thread. `label` names the list; with an `id`, it can take the focus. */
export function Timeline({
  steps,
  label,
  id,
}: {
  steps: readonly TimelineStep[];
  label: string;
  id?: string;
}) {
  const format = useFormatter();
  return (
    // role="list": Tailwind removes list-style, and Safari then drops the list's semantics.
    <ol
      role="list"
      aria-label={label}
      id={id}
      tabIndex={id ? -1 : undefined}
      className="flex flex-col rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {steps.map((step, index) => {
        const Icon = step.icon;
        const last = index === steps.length - 1;
        return (
          <li key={step.key} className="relative flex gap-3 pb-6 last:pb-0">
            {/* The thread between the steps, under the dots. */}
            {!last && (
              <span aria-hidden className="absolute start-3.5 top-8 bottom-0 w-px bg-border" />
            )}
            <span
              aria-hidden
              className={cn(
                "relative z-raised grid size-7 shrink-0 place-items-center rounded-full",
                DOT[step.tone],
              )}
            >
              <Icon className="size-4" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1 text-body leading-snug text-muted-foreground">
              <p>
                {step.text}
                {step.tags && (
                  <span className="ms-1.5 inline-flex gap-1 align-middle">{step.tags}</span>
                )}
              </p>
              <p className="text-caption">
                <time dateTime={step.at.toISOString()}>
                  {format.dateTime(step.at, {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Europe/Madrid",
                  })}
                </time>
              </p>
              {step.detail}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
