"use client";

import { useTranslations } from "next-intl";

// The design system's D-04: undoing a decision is not a danger, so it says in rows what stays and
// what changes, never in red. D-09 and D-10 use the same rows for a person: what they gain, lose
// and keep. D-11 says what a delete takes and what it keeps. D-13 says, before an invitation is
// accepted, what its role will see and can or cannot do. D-14 says, when saving stops, what is safe
// and what is lost.

export type StayOrChange = readonly [
  kind:
    | "kept"
    | "changes"
    | "gains"
    | "loses"
    | "keeps"
    | "deletes"
    | "sees"
    | "can"
    | "cannot"
    | "safe"
    | "lost",
  text: string,
];

export function StaysAndChanges({ rows }: { rows: readonly StayOrChange[] }) {
  const t = useTranslations("Decisions");
  return (
    // role="list": Tailwind removes list-style, and Safari then drops the list's semantics.
    <ul role="list" className="divide-y rounded-lg border text-small">
      {rows.map(([kind, text], index) => (
        <li key={`${index}-${kind}`} className="flex gap-3 px-4 py-3">
          <span className="w-24 shrink-0 font-semibold">{t(kind)}</span>
          <span className="text-muted-foreground">{text}</span>
        </li>
      ))}
    </ul>
  );
}
