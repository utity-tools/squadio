import { type ReactNode, type Ref, useId } from "react";

import { cn } from "@/lib/utils";

// The settings pattern: titled sections of rows in one bordered box, each row naming a setting at
// the start and holding its control at the end, or under it at full width when the row is narrow.

type SettingsSectionProps = {
  title: ReactNode;
  /** The heading's place in the page. */
  level?: 2 | 3;
  /** What cannot be undone, last in the page: the box and the title in red. */
  danger?: boolean;
  /** Takes the focus when a row leaves with the button that had it. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** What is said of the whole section, before its box. */
  note?: ReactNode;
  children: ReactNode;
};

export function SettingsSection({
  title,
  level = 2,
  danger = false,
  headingRef,
  note,
  children,
}: SettingsSectionProps) {
  const id = useId();
  const Heading = `h${level}` as const;
  return (
    <section aria-labelledby={id} className="@container flex w-full min-w-0 flex-col gap-3">
      <Heading
        id={id}
        ref={headingRef}
        tabIndex={headingRef ? -1 : undefined}
        className={cn("text-title font-semibold", danger && "text-status-bad-text")}
      >
        {title}
      </Heading>
      {note}
      <div
        data-slot="settings-box"
        className={cn(
          "rounded-lg border",
          ROWS,
          danger && "divide-status-bad/50 border-status-bad/50",
        )}
      >
        {children}
      </div>
    </section>
  );
}

const ROWS = "divide-y";

/** The rows of a section, when they are the same kind of thing: a list. */
export function SettingsList({ children }: { children: ReactNode }) {
  // role="list": Tailwind removes list-style, and Safari then drops the list's semantics.
  return (
    <ul role="list" className={ROWS}>
      {children}
    </ul>
  );
}

type SettingsRowProps = {
  title: ReactNode;
  /** The title as a heading, where the row is a part of the page. */
  level?: 3 | 4;
  description?: ReactNode;
  as?: "div" | "li";
  /** What is said of this row, under its setting and its control. */
  below?: ReactNode;
  children?: ReactNode;
};

export function SettingsRow({
  title,
  level,
  description,
  as: Row = "div",
  below,
  children,
}: SettingsRowProps) {
  const Title = level ? (`h${level}` as const) : "p";
  return (
    <Row className="flex flex-col gap-2 px-4 py-4">
      <div className="flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Title className="text-body font-semibold wrap-anywhere">{title}</Title>
          {description && (
            <p className="text-small wrap-anywhere text-muted-foreground">{description}</p>
          )}
        </div>
        {children && (
          <div className="flex shrink-0 flex-col gap-2 @lg:flex-row @lg:items-center">
            {children}
          </div>
        )}
      </div>
      {below}
    </Row>
  );
}
