import { CheckIcon as TickIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// ADR 0017's checks pattern, as a pull request's merge box: a verdict that may hold the main
// action, over the checks it sums up. Choosing a revision and reviewing an import use it.

export type CheckTone = "ok" | "warn" | "bad";

const ICONS = {
  ok: { Icon: TickIcon, color: "text-status-ok" },
  warn: { Icon: TriangleAlertIcon, color: "text-status-warn" },
  bad: { Icon: XIcon, color: "text-status-bad" },
} satisfies Record<CheckTone, unknown>;

/** What a check says, as an icon. Its words are beside it: screen readers skip it. */
export function CheckIcon({ tone, className }: { tone: CheckTone; className?: string }) {
  const { Icon, color } = ICONS[tone];
  return <Icon aria-hidden="true" className={cn("size-4 shrink-0", color, className)} />;
}

type VerdictProps = {
  /** Null while the checks run: the verdict then only says so. */
  tone: CheckTone | null;
  title: ReactNode;
  detail?: ReactNode;
  /** The detail's id, for the action it explains. */
  detailId?: string;
  actions?: ReactNode;
};

/**
 * The box's first block. The title is a live region that stays from loading to the answer, since a
 * screen reader does not announce one that arrives with its text.
 */
export function Verdict({ tone, title, detail, detailId, actions }: VerdictProps) {
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-3">
      <div className={cn("flex flex-1 items-start gap-3", actions ? "min-w-60" : "min-w-0")}>
        {tone && <CheckIcon tone={tone} className="mt-0.5" />}
        <div className="flex min-w-0 flex-col gap-0.5">
          <p
            role="status"
            className={cn("text-body", tone ? "font-semibold" : "text-muted-foreground")}
          >
            {title}
          </p>
          {detail && (
            <p id={detailId} className="text-small text-muted-foreground">
              {detail}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
