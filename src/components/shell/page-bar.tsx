import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type Crumb = {
  label: string;
  /** Where the crumb leads; only for pages that exist. The last crumb never links. */
  href?: string;
};

type PageBarProps = {
  /** The page's trail, the last crumb the page itself; a section's own page has one crumb. */
  crumbs: Crumb[];
  /** The page's name: its h1. */
  title: ReactNode;
  /** A line under the title, such as the project a page belongs to. */
  subtitle?: ReactNode;
  /** What says where the page's thing stands, beside its name: a state's chip. */
  mark?: ReactNode;
  /** What the page is doing, as its saving: after the name, or under it where it does not fit. */
  status?: ReactNode;
  /** An id for the h1, which then takes the focus from a script. */
  titleId?: string;
  /** Not a heading in a sample, whose page has its own h1. */
  titleAs?: "h1" | "p";
  /** A tool's bar, as the editor's: the name is one size smaller, and leaves its room to the tool. */
  dense?: boolean;
  /** The page's own actions, at the bar's end. */
  actions?: ReactNode;
  className?: string;
};

/**
 * The one bar that names a page (ADR 0019, rule 5), laid out by its own width, not the screen's.
 * Narrow, as on a phone, it is one row: «‹» back to the parent, the title with its subtitle, and the
 * actions. From `@xl` the whole trail stands above the title, as on a desk (design system, N-02).
 * The trail narrows to the parent alone: the parent's page leads to the rest. Actions that leave the
 * title less than 10rem go under it.
 */
export function PageBar({
  crumbs,
  title,
  subtitle,
  mark,
  status,
  titleId,
  titleAs = "h1",
  dense = false,
  actions,
  className,
}: PageBarProps) {
  const back = parentOf(crumbs) >= 0;
  const Title = titleAs;

  const heading = (
    <Title
      id={titleId}
      tabIndex={titleId === undefined ? undefined : -1}
      className={cn(
        "rounded-sm font-semibold wrap-anywhere",
        dense ? "text-heading" : "text-title @xl:text-page",
      )}
    >
      {title}
    </Title>
  );

  return (
    <header className={cn("@container", className)}>
      <div
        className={cn(
          "grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-3 @xl:grid-cols-1",
          dense && "@xl:gap-y-1",
        )}
      >
        {crumbs.length > 1 && <Trail crumbs={crumbs} />}
        <div
          className={cn(
            "flex min-w-0 flex-wrap justify-between gap-x-3 gap-y-3 @xl:items-center",
            back ? "items-start" : "col-span-2 items-center @xl:col-span-1",
          )}
        >
          <div
            className={cn(
              "flex min-w-0 flex-[1_1_10rem] flex-col gap-0.5",
              // «‹» is taller than the title's first line: this centres one on the other.
              back && "pt-1 @xl:pt-0 pointer-coarse:pt-2 @xl:pointer-coarse:pt-0",
            )}
          >
            {mark || status ? (
              <div className="flex min-w-0 flex-wrap items-center gap-x-4">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  {heading}
                  {mark}
                </div>
                {status && <div className="min-w-0 flex-[1_1_12rem]">{status}</div>}
              </div>
            ) : (
              heading
            )}
            {subtitle && (
              <p className="max-w-prose text-body wrap-anywhere text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
    </header>
  );
}

/** The way back: the parent's place, when it has a page to go back to, or -1. */
function parentOf(crumbs: Crumb[]) {
  const parent = crumbs.length - 2;
  return crumbs[parent]?.href ? parent : -1;
}

/**
 * The page's trail (design system, N-02), by the width of the container it is in: whole and on one
 * line from `@xl`, where a long name is cut with «…»; narrower, «‹» back to the parent alone.
 */
export function Trail({ crumbs, label }: { crumbs: Crumb[]; label?: string }) {
  const t = useTranslations("Shell");
  const current = crumbs.length - 1;
  const parent = parentOf(crumbs);

  return (
    // With nowhere to go back to, a narrow bar has no trail at all, not an empty one.
    <nav
      aria-label={label ?? t("breadcrumb")}
      className={cn("min-w-0", parent < 0 && "hidden @xl:block")}
    >
      <ol className="flex min-w-0 items-center gap-1 text-small text-muted-foreground">
        {crumbs.map((crumb, index) => (
          <li
            key={`${index}-${crumb.label}`}
            className={cn(
              "items-center gap-1",
              index === parent ? "flex" : "hidden @xl:flex",
              // The root is the section's name, always short: what is cut is what follows.
              index === 0 ? "shrink-0" : "min-w-0",
            )}
          >
            {index === current ? (
              <span
                aria-current="page"
                className="truncate rounded-md tint-brand px-2 py-0.5 font-semibold text-brand-text"
              >
                {crumb.label}
              </span>
            ) : crumb.href ? (
              <Link
                href={crumb.href}
                className={cn(
                  "min-w-0 rounded-md hover:text-foreground",
                  index === parent &&
                    "-ms-2 inline-flex size-9 shrink-0 items-center justify-center hover:bg-accent @xl:ms-0 @xl:size-auto @xl:hover:bg-transparent pointer-coarse:size-11 @xl:pointer-coarse:size-auto",
                  "@xl:truncate @xl:hover:underline @xl:pointer-coarse:leading-11",
                )}
              >
                {index === parent && (
                  <ChevronLeftIcon aria-hidden className="size-5 shrink-0 @xl:hidden" />
                )}
                {index === parent ? (
                  <span className="sr-only @xl:not-sr-only @xl:flex @xl:min-w-0">
                    <span className="block truncate">{crumb.label}</span>
                  </span>
                ) : (
                  crumb.label
                )}
              </Link>
            ) : (
              <span className="truncate">{crumb.label}</span>
            )}
            {index < current && (
              <ChevronRightIcon aria-hidden className="hidden size-4 shrink-0 @xl:block" />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
