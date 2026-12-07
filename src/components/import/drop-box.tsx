import { FileSpreadsheetIcon, TriangleAlertIcon, UploadIcon } from "lucide-react";
import type { ComponentProps, ReactNode, Ref } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The drop box's states: nothing chosen, a file dragged over it, the file chosen, one refused. */
export type DropState = "idle" | "over" | "ready" | "bad";

const ICONS = {
  idle: UploadIcon,
  over: UploadIcon,
  ready: FileSpreadsheetIcon,
  bad: TriangleAlertIcon,
};

type DropBoxProps = Omit<ComponentProps<"div">, "title"> & {
  state: DropState;
  title: ReactNode;
  detail: ReactNode;
  /** The button's words: it chooses a file, changes it, or chooses another. */
  action: ReactNode;
  actionRef?: Ref<HTMLButtonElement>;
  onAction?: () => void;
};

/**
 * M-01: one box of one height in four states, taller only when large text needs it. Icon, texts and
 * button keep their place, so nothing moves; a refused file says why and what to do, as an alert. The button is one button in
 * one place, its words changing with the box, so the focus stays on it; hidden while a file is
 * dragged over.
 */
export function DropBox({
  state,
  title,
  detail,
  action,
  actionRef,
  onAction,
  className,
  ...props
}: DropBoxProps) {
  const Icon = ICONS[state];
  return (
    <div
      data-state={state}
      className={cn(
        "flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border px-4 py-4 text-center transition-colors duration-(--duration-fast) motion-reduce:transition-none",
        state === "idle" && "border-dashed border-input bg-subtle",
        state === "over" && "border-brand-solid tint-brand",
        state === "ready" && "bg-card",
        state === "bad" && "border-status-bad/50 tint-bad",
        className,
      )}
      {...props}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "size-5 shrink-0",
          state === "bad"
            ? "text-status-bad-text"
            : state === "ready"
              ? "text-status-ok-text"
              : "text-muted-foreground",
        )}
      />
      {/* A refusal is a new node, so screen readers announce it. */}
      <span
        key={state === "bad" ? "refusal" : "texts"}
        role={state === "bad" ? "alert" : undefined}
        className="flex max-w-full min-w-0 flex-col gap-0.5"
      >
        <span className="truncate text-body font-semibold">{title}</span>
        <span className="text-small text-muted-foreground">{detail}</span>
      </span>
      <span className="flex h-8 items-center">
        <Button
          type="button"
          ref={actionRef}
          size="sm"
          variant="outline"
          className={cn(state === "over" && "invisible")}
          onClick={onAction}
        >
          {action}
        </Button>
      </span>
    </div>
  );
}
