"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { useShellPlacement } from "./placement";

export type Crumb = {
  label: string;
  /** Where the crumb leads; only for pages that exist. The last crumb never links. */
  href?: string;
};

/**
 * The page's trail (design system, N-02). Above the page, from lg, on one line: the last crumb is
 * the current page, on the brand's tint, and a long name is cut with «…». In the bar below lg, only
 * the way back, with the parent's name, or else the page's title: its heading names it whole.
 */
export function Breadcrumbs({ items, label }: { items: Crumb[]; label?: string }) {
  const t = useTranslations("Shell");
  const name = label ?? t("breadcrumb");
  const placement = useShellPlacement();
  const current = items.length - 1;

  if (placement === "bar") {
    const parent = items[current - 1];
    return (
      <nav aria-label={name} className="min-w-0 text-body text-muted-foreground">
        {parent?.href ? (
          <Link
            href={parent.href}
            className="flex min-h-11 w-fit max-w-full items-center gap-1 rounded-md hover:text-foreground"
          >
            <ChevronLeftIcon aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{parent.label}</span>
          </Link>
        ) : (
          <p aria-current="page" className="truncate">
            {items[current]?.label}
          </p>
        )}
      </nav>
    );
  }

  return (
    <nav aria-label={name} className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-small text-muted-foreground">
        {items.map((item, index) => (
          <li
            key={`${index}-${item.label}`}
            // The root is the section's name, always short: what is cut is the names after it.
            className={cn(
              "flex items-center gap-1",
              index === 0 && current > 0 ? "shrink-0" : "min-w-0",
            )}
          >
            {index === current ? (
              <span
                aria-current="page"
                className="truncate rounded-md tint-brand px-2 py-0.5 font-semibold text-brand-text"
              >
                {item.label}
              </span>
            ) : item.href ? (
              <Link
                href={item.href}
                className="truncate rounded-sm hover:text-foreground hover:underline pointer-coarse:py-3"
              >
                {item.label}
              </Link>
            ) : (
              <span className="truncate">{item.label}</span>
            )}
            {index < current && <ChevronRightIcon aria-hidden className="size-4 shrink-0" />}
          </li>
        ))}
      </ol>
    </nav>
  );
}
