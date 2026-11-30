import { CheckIcon, LockIcon, PlusIcon, SearchIcon, TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// A state's picture: the screen that would be there, in outline. Decoration, so its texts say it all.

export type SceneName =
  | "projects"
  | "people"
  | "team"
  | "search"
  | "done"
  | "scenarios"
  | "missing"
  | "broken"
  | "access";

const Line = ({ className }: { className?: string }) => (
  <span className={cn("block h-1.5 rounded-full bg-border", className)} />
);

const Mark = ({ className }: { className?: string }) => (
  <span className={cn("block size-5 shrink-0 rounded-sm bg-muted", className)} />
);

const Tile = ({ className, children }: { className?: string; children: ReactNode }) => (
  <span
    className={cn(
      "flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-2 shadow-sm",
      className,
    )}
  >
    {children}
  </span>
);

const Words = ({ wide = "w-24" }: { wide?: string }) => (
  <span className="flex flex-1 flex-col gap-1.5">
    <Line className={cn("bg-muted-foreground/40", wide)} />
    <Line className="w-14" />
  </span>
);

/** Three rows that fade out, the first in full. */
function Stack({ rows }: { rows: readonly ReactNode[] }) {
  return (
    <span className="flex w-64 flex-col items-center gap-2">
      {rows.map((row, index) => (
        <span
          key={index}
          className={cn(
            "w-full",
            index === 1 && "px-3 opacity-60",
            index === 2 && "px-6 opacity-30",
          )}
        >
          {row}
        </span>
      ))}
    </span>
  );
}

const Badge = ({ className, children }: { className?: string; children: ReactNode }) => (
  <span
    className={cn("grid size-5 shrink-0 place-items-center rounded-full [&_svg]:size-3", className)}
  >
    {children}
  </span>
);

function Seat({ kind }: { kind: "full" | "empty" | "lost" }) {
  return (
    <span
      className={cn(
        "flex h-12 w-28 items-center gap-2 rounded-lg border px-3",
        kind === "full" && "bg-card shadow-sm",
        kind === "empty" && "border-dashed border-brand bg-transparent",
        kind === "lost" && "border-dashed border-input bg-transparent",
      )}
    >
      {kind === "full" && (
        <>
          <Mark className="rounded-full" />
          <Words wide="w-10" />
        </>
      )}
      {kind === "empty" && <PlusIcon className="mx-auto size-4 text-brand-text" />}
      {kind === "lost" && (
        <span className="mx-auto font-mono text-small text-muted-foreground">404</span>
      )}
    </span>
  );
}

function Tree({
  top,
  left,
  right,
}: {
  top: "full" | "empty" | "lost";
  left: "full" | "empty";
  right: "full" | "empty" | "lost";
}) {
  return (
    <span className="flex flex-col items-center">
      <Seat kind={top} />
      <span className="h-3 w-px bg-border" />
      <span className="h-3 w-32 rounded-t-lg border-x border-t" />
      <span className="flex gap-4">
        <Seat kind={left} />
        <Seat kind={right} />
      </span>
    </span>
  );
}

function picture(name: SceneName) {
  const row = (mark: ReactNode, end?: ReactNode, wide?: string) => (
    <Tile>
      {mark}
      <Words wide={wide} />
      {end}
    </Tile>
  );
  const plain = row(<Mark />, <Line className="w-8" />, "w-20");
  switch (name) {
    case "projects":
      return (
        <Stack
          rows={[
            row(
              <Badge className="bg-brand-solid text-brand-solid-foreground">
                <PlusIcon />
              </Badge>,
              <Line className="w-10 bg-brand/40" />,
            ),
            plain,
            plain,
          ]}
        />
      );
    case "people":
      return (
        <Stack
          rows={[80, 45, 20].map((share) =>
            row(
              <Mark className="rounded-full" />,
              <span className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-brand"
                  style={{ width: `${share}%` }}
                />
              </span>,
            ),
          )}
        />
      );
    case "team":
      return <Tree top="full" left="empty" right="empty" />;
    case "search":
      return (
        <Stack
          rows={[
            <Tile key="s" className="rounded-full py-2">
              <SearchIcon className="size-4 text-brand-text" />
              <Line className="w-20 bg-muted-foreground/40" />
            </Tile>,
            plain,
            plain,
          ]}
        />
      );
    case "done":
      return (
        <Stack
          rows={[0, 1, 2].map(() =>
            row(
              <Badge className="tint-ok text-status-ok-text">
                <CheckIcon />
              </Badge>,
              <Line className="w-8" />,
            ),
          )}
        />
      );
    case "scenarios":
      return (
        <span className="flex items-end gap-3">
          {[
            ["h-24", false],
            ["h-28", true],
            ["h-20", false],
          ].map(([height, main], index) => (
            <span
              key={index}
              className={cn(
                "flex w-20 flex-col justify-between rounded-lg border p-3",
                height,
                main ? "border-brand-solid bg-card shadow-sm" : "border-dashed border-input",
              )}
            >
              <Line className={cn("w-10", main && "bg-muted-foreground/40")} />
              <Line className={cn("w-full", main && "bg-brand")} />
            </span>
          ))}
        </span>
      );
    case "missing":
      return <Tree top="full" left="full" right="lost" />;
    case "broken":
      return (
        <Stack
          rows={[
            row(
              <Badge className="tint-warn text-status-warn-text">
                <TriangleAlertIcon />
              </Badge>,
              <Line className="w-8" />,
              "w-16",
            ),
            plain,
            plain,
          ]}
        />
      );
    case "access":
      return (
        <Stack
          rows={[0, 1, 2].map(() =>
            row(
              <Mark className="rounded-full" />,
              <span className="flex h-5 w-16 items-center justify-center rounded-sm bg-muted text-muted-foreground">
                <LockIcon className="size-3" />
              </span>,
            ),
          )}
        />
      );
  }
}

export function Scene({ name, className }: { name: SceneName; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-48 items-center justify-center overflow-hidden bg-subtle bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[1rem_1rem] px-4",
        className,
      )}
    >
      {picture(name)}
    </span>
  );
}

/**
 * A state of a place: its picture, what is going on and the way on. Its width decides: narrow, the
 * picture goes on top; from 42rem, at the end.
 */
export function StatePanel({
  scene,
  code,
  title,
  text,
  actions,
  note,
  large = false,
}: {
  scene: SceneName;
  /** A word above the title, such as «Error 404». */
  code?: string;
  title: string;
  text: string;
  actions?: ReactNode;
  note?: ReactNode;
  large?: boolean;
}) {
  return (
    <div className="@container h-full overflow-hidden rounded-xl border bg-card">
      <div className="flex h-full flex-col @2xl:grid @2xl:grid-cols-2">
        <Scene
          name={scene}
          className={cn(
            "border-b @2xl:order-last @2xl:h-full @2xl:border-s @2xl:border-b-0",
            large && "@2xl:min-h-80",
          )}
        />
        <div className={cn("flex flex-1 flex-col justify-center gap-6 p-6", large && "@2xl:p-12")}>
          <div className="flex flex-1 flex-col gap-1 @2xl:flex-none">
            {code && <p className="text-caption font-semibold text-brand-text">{code}</p>}
            <p
              className={cn(
                "font-heading font-semibold text-balance",
                large ? "text-page" : "text-heading",
              )}
            >
              {title}
            </p>
            <p className="text-body text-muted-foreground">{text}</p>
          </div>
          {(actions || note) && (
            <div className="flex flex-col gap-4">
              {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
              {note && <p className="text-caption text-muted-foreground">{note}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
