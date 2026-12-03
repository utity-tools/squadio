import {
  CircleCheckIcon,
  CircleDashedIcon,
  GitBranchIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import { type ReactNode, useId } from "react";

import { cn } from "@/lib/utils";

/** Where a decision stands. The words say it: the tone only colours it. */
export type DecisionTone = "draft" | "alternative" | "ready" | "attention" | "blocked" | "chosen";

export const DECISION_TONES: Record<
  DecisionTone,
  { icon: LucideIcon; disc: string; edge: string }
> = {
  draft: { icon: CircleDashedIcon, disc: "bg-muted text-muted-foreground", edge: "" },
  alternative: { icon: GitBranchIcon, disc: "bg-alt text-alt-foreground", edge: "border-alt" },
  ready: {
    icon: CircleCheckIcon,
    disc: "tint-ok text-status-ok-text",
    edge: "border-status-ok/50",
  },
  attention: {
    icon: TriangleAlertIcon,
    disc: "tint-warn text-status-warn-text",
    edge: "border-status-warn/50",
  },
  blocked: {
    icon: TriangleAlertIcon,
    disc: "tint-bad text-status-bad-text",
    edge: "border-status-bad/50",
  },
  chosen: {
    icon: CircleCheckIcon,
    disc: "bg-brand-solid text-brand-solid-foreground",
    edge: "border-brand-solid",
  },
};

/**
 * Where things stand, why, and the next step: the same box in the scenario's card, the revision and
 * Inicio. Its width decides its layout, never its texts: narrow, the buttons go in a foot of their
 * own, at the end as in a dialog; from 36rem, beside the texts. The icon and the texts stay in the
 * same place whatever they say. With an id it is a group named by its title and described by its
 * detail, which a page moves the focus to once a decision is made.
 */
export function DecisionBox({
  id,
  tone,
  title,
  detail,
  actions,
  children,
}: {
  /** Where a page moves the focus once the decision it says is made. */
  id?: string;
  tone: DecisionTone;
  title: ReactNode;
  detail: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { icon: Icon, disc, edge } = DECISION_TONES[tone];
  const titleId = useId();
  const detailId = useId();
  return (
    <div
      id={id}
      role={id ? "group" : undefined}
      aria-labelledby={id ? titleId : undefined}
      aria-describedby={id ? detailId : undefined}
      tabIndex={id ? -1 : undefined}
      data-slot="decision-box"
      className={cn("@container flex flex-col overflow-hidden rounded-lg border bg-card", edge)}
    >
      <div className="flex flex-1 flex-col @xl:flex-row @xl:items-center">
        <div className="flex flex-1 items-start gap-4 p-4">
          <span
            data-slot="decision-disc"
            aria-hidden
            className={cn("mt-1 grid size-8 shrink-0 place-items-center rounded-full", disc)}
          >
            <Icon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p id={titleId} className="text-body font-semibold">
              {title}
            </p>
            <p id={detailId} className="text-small text-muted-foreground">
              {detail}
            </p>
          </div>
        </div>
        {actions && (
          <div
            data-slot="decision-actions"
            className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-subtle px-4 py-3 @xl:border-0 @xl:bg-transparent @xl:ps-0"
          >
            {actions}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
