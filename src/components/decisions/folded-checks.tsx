"use client";

import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { CheckIcon, type CheckTone } from "@/components/ui/checks";

// The design system's D-03: what changed stays open, what did not folds into one line.

/** A check that found something: its area and what it found, a sentence each. */
export type FoundCheck = { tone: CheckTone; area: string; lines: readonly string[] };

export function FoldedChecks({
  found,
  same,
}: {
  found: readonly FoundCheck[];
  /** The areas where nothing changed, by name. */
  same: readonly string[];
}) {
  const t = useTranslations("Decisions");
  return (
    <div className="divide-y rounded-lg border">
      {/* role="list": Tailwind removes list-style, and Safari then drops the list's semantics. */}
      {found.length > 0 && (
        <ul role="list" className="divide-y">
          {found.map(({ tone, area, lines }) => (
            <li key={area} className="flex gap-3 px-4 py-3">
              <CheckIcon tone={tone} className="mt-0.5" />
              <div className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
                <p className="text-small font-semibold">{area}</p>
                {lines.map((line, index) => (
                  <p key={index} className="text-small text-muted-foreground">
                    {line}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      {same.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 text-small focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            <CheckIcon tone="ok" />
            <span className="flex-1">
              {t(found.length === 0 ? "allUnchanged" : "unchanged", { count: same.length })}
            </span>
            <ChevronRightIcon
              aria-hidden="true"
              className="size-4 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
            />
          </summary>
          <ul
            role="list"
            className="flex flex-col gap-1 px-4 ps-11 pb-3 text-small text-muted-foreground"
          >
            {same.map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
