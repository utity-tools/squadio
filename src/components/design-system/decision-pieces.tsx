"use client";

import { cn } from "@/lib/utils";
import {
  ArrowRightIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  GitBranchIcon,
  TriangleAlertIcon,
  UserIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckIcon, type CheckTone } from "@/components/ui/checks";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const useSay = () => useTranslations("DesignSystem.samples.decisionPieces");

// ---------------------------------------------------------------- the pieces

export type Tone = "draft" | "alternative" | "ready" | "attention" | "blocked" | "chosen";

export const TONES: Record<Tone, { icon: LucideIcon; disc: string; edge: string }> = {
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
 * Where things stand, why, and the next step: the same box in the card, the revision and Inicio.
 * The box's width decides its layout, never its texts: narrow, the buttons go in a foot of their
 * own, at the end as in a dialog; from 36rem, beside the texts. The icon and the texts stay in the same place whatever they say.
 */
export function DecisionBox({
  tone,
  title,
  detail,
  actions,
  children,
}: {
  tone: Tone;
  title: ReactNode;
  detail: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { icon: Icon, disc, edge } = TONES[tone];
  return (
    <div className={cn("@container flex flex-col overflow-hidden rounded-lg border bg-card", edge)}>
      <div className="flex flex-1 flex-col @xl:flex-row @xl:items-center">
        <div className="flex flex-1 items-start gap-4 p-4">
          <span
            aria-hidden
            className={cn("mt-1 grid size-8 shrink-0 place-items-center rounded-full", disc)}
          >
            <Icon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-body font-semibold">{title}</p>
            <p className="text-small text-muted-foreground">{detail}</p>
          </div>
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-subtle px-4 py-3 @xl:border-0 @xl:bg-transparent @xl:ps-0">
            {actions}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

export type Side = {
  label: string;
  name: string;
  figure: string;
  chip: ReactNode;
};

export function SideCard({ side, strong = false }: { side: Side; strong?: boolean }) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col gap-1 rounded-lg border p-4",
        strong ? "border-brand-solid" : "bg-subtle",
      )}
    >
      <p className={cn("text-caption", strong ? "text-brand-text" : "text-muted-foreground")}>
        {side.label}
      </p>
      <p className="text-body font-semibold wrap-anywhere">{side.name}</p>
      <p className="text-title font-semibold whitespace-nowrap tabular-nums">{side.figure}</p>
      <span>{side.chip}</span>
    </div>
  );
}

/** What the decision swaps: never a paragraph, always the two of them face to face. */
export function Swap({ from, to }: { from?: Side; to: Side }) {
  return (
    <div className="@container">
      <div className="flex flex-col items-stretch gap-2 @md:flex-row @md:items-center">
        {from && (
          <>
            <SideCard side={from} />
            <ArrowRightIcon
              aria-hidden
              className="size-4 shrink-0 rotate-90 self-center text-muted-foreground @md:rotate-0"
            />
          </>
        )}
        <SideCard side={to} strong />
      </div>
    </div>
  );
}

export type Check = readonly [tone: CheckTone, area: string, text: string];

/** What changed stays open; what did not folds into one line. */
export function Checks({ changed, same }: { changed: readonly Check[]; same: readonly string[] }) {
  const t = useSay();
  return (
    <div className="divide-y rounded-lg border">
      {changed.map(([tone, area, text]) => (
        <div key={area} className="flex gap-3 px-4 py-3">
          <CheckIcon tone={tone} className="mt-0.5" />
          <p className="text-small">
            <span className="block font-semibold">{area}</span>
            <span className="text-muted-foreground">{text}</span>
          </p>
        </div>
      ))}
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-small [&::-webkit-details-marker]:hidden">
          <CheckIcon tone="ok" />
          <span className="flex-1">
            {changed.length === 0
              ? t("checksUnchanged", { count: same.length })
              : t("unchanged", { count: same.length })}
          </span>
          <ChevronRightIcon
            aria-hidden
            className="size-4 text-muted-foreground transition-transform group-open:rotate-90"
          />
        </summary>
        <ul className="flex flex-col gap-1 px-4 ps-11 pb-3 text-small text-muted-foreground">
          {same.map((area) => (
            <li key={area}>{area}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** The one confirmation: a question, what changes, what to know, and the verb. */
export function Confirm({
  trigger,
  title,
  description,
  confirm,
  busy,
  danger = false,
  blocked = false,
  ready = true,
  onConfirm,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirm: string;
  busy: string;
  danger?: boolean;
  blocked?: boolean;
  /** Whether it can be confirmed yet: a deletion waits for the name. */
  ready?: boolean;
  onConfirm?: () => void;
  children?: ReactNode;
}) {
  const t = useSay();
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !waiting && setOpen(next)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <div className="flex flex-col gap-1">
          <DialogTitle className="text-start leading-normal">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </div>
        {children}
        <DialogFooter className="py-4">
          <DialogClose asChild>
            <Button variant="outline">{blocked ? t("close") : t("cancel")}</Button>
          </DialogClose>
          {!blocked && (
            <Button
              variant={danger ? "destructive" : "default"}
              aria-disabled={waiting || !ready}
              className="aria-disabled:opacity-50"
              onClick={() => {
                if (waiting || !ready) return;
                setWaiting(true);
                setTimeout(() => {
                  setWaiting(false);
                  setOpen(false);
                  onConfirm?.();
                }, 700);
              }}
            >
              {waiting ? busy : confirm}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Rows of what a decision keeps and what it changes: the same list for all of them. */
export function Effects({ rows }: { rows: readonly (readonly [kind: string, text: string])[] }) {
  return (
    <ul className="divide-y rounded-lg border text-small">
      {rows.map(([kind, text]) => (
        <li key={text} className="flex gap-3 px-4 py-3">
          <span className="w-20 shrink-0 font-semibold">{kind}</span>
          <span className="text-muted-foreground">{text}</span>
        </li>
      ))}
    </ul>
  );
}

export function Who({
  name,
  detail,
  children,
}: {
  name: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <UserIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-40 flex-1">
        <p className="text-body font-semibold">{name}</p>
        <p className="text-small text-muted-foreground">{detail}</p>
      </div>
      {children}
    </div>
  );
}
