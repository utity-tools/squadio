import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Scene, type SceneName } from "./scene";

type StatePanelProps = {
  scene: SceneName;
  /** A word above the title, such as «Error 404». */
  code?: ReactNode;
  title: ReactNode;
  /** One sentence on what to do next. */
  text?: ReactNode;
  /** The one main action and a way out, if they exist. */
  actions?: ReactNode;
  note?: ReactNode;
  /** The heading's level in its page; without one the title is a paragraph. */
  level?: 1 | 2 | 3;
  /** For the region around it to name itself after the title. */
  titleId?: string;
  /** `large` is a page's only content; `compact`, a narrow place such as the bench. */
  size?: "compact" | "default" | "large";
  /** Off where its place already draws the border, such as a list's box. */
  framed?: boolean;
  className?: string;
};

/**
 * A state of a place: its picture, what is going on and the way on. Its width decides: narrow, the
 * picture goes on top; from 42rem, at the end. No exclamations, and no action the app cannot take.
 */
export function StatePanel({
  scene,
  code,
  title,
  text,
  actions,
  note,
  level,
  titleId,
  size = "default",
  framed = true,
  className,
}: StatePanelProps) {
  const Title = level ? (`h${level}` as const) : "p";
  const large = size === "large";
  const compact = size === "compact";
  return (
    <div
      data-slot="state-panel"
      className={cn("@container overflow-hidden", framed && "rounded-xl border bg-card", className)}
    >
      <div className="flex h-full flex-col @2xl:grid @2xl:grid-cols-2">
        <Scene
          name={scene}
          className={cn(
            "shrink-0 border-b @2xl:order-last @2xl:h-full @2xl:border-s @2xl:border-b-0",
            compact ? "h-40 @2xl:min-h-40" : "@2xl:min-h-48",
            large && "@2xl:min-h-80",
          )}
        />
        <div
          className={cn(
            "flex flex-1 flex-col justify-center",
            compact ? "gap-4 p-4" : "gap-6 p-6",
            large && "@2xl:p-12",
          )}
        >
          <div className="flex flex-1 flex-col gap-1 @2xl:flex-none">
            {code && <p className="text-caption font-semibold text-brand-text">{code}</p>}
            <Title
              id={titleId}
              className={cn(
                "font-heading font-semibold text-balance wrap-anywhere",
                large ? "text-page" : "text-heading",
              )}
            >
              {title}
            </Title>
            {text && <p className="text-body text-muted-foreground">{text}</p>}
          </div>
          {(actions || note) && (
            <div className="flex flex-col gap-4">
              {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
              {note && <div className="text-caption text-muted-foreground">{note}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
