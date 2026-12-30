import { UserIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Chip } from "@/components/ui/chip";
import { RowGrid } from "@/components/ui/list-rows";
import { Meter } from "@/components/ui/meter";
import { isOverbooked } from "@/lib/lists/people";
import type { ListedPerson } from "@/lib/people/person-form";
import { cn } from "@/lib/utils";

/**
 * One person on the lists' grid (I-03): their icon, name, category, area and weekly hours, today's
 * occupancy and, for who may write people, «Editar». Narrow, the occupancy goes below.
 */
export function PersonRow({
  person,
  category,
  small,
  action,
}: {
  person: ListedPerson;
  /** Their category's name. */
  category: string | undefined;
  /** Whether rule j warns of their category: only with rate access. */
  small: boolean;
  /** «Editar», or null where the page only reads. */
  action: ReactNode;
}) {
  const t = useTranslations("People");
  const format = useFormatter();
  return (
    <RowGrid
      className={
        action
          ? "grid-cols-[1rem_minmax(0,1fr)_auto] @2xl:grid-cols-[1rem_minmax(0,1fr)_7rem_auto]"
          : "grid-cols-[1rem_minmax(0,1fr)] @2xl:grid-cols-[1rem_minmax(0,1fr)_7rem]"
      }
    >
      <UserIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold wrap-anywhere">{person.name}</span>
          {!person.active && <Chip tone="muted">{t("inactive")}</Chip>}
        </div>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-small text-muted-foreground">
          <span>{category}</span>
          {person.area !== null && <span>· {person.area}</span>}
          <span>· {t("hours", { hours: format.number(person.weeklyHours) })}</span>
          {small && (
            <Chip tone="warn" title={t("small")}>
              <span aria-hidden>{t("smallShort")}</span>
              <span className="sr-only">{t("small")}</span>
            </Chip>
          )}
        </div>
      </div>
      <Occupancy
        percent={person.occupancy}
        className={cn(
          "col-start-2 @2xl:col-start-auto",
          action && "@max-2xl:order-2 @max-2xl:col-span-2",
        )}
      />
      {action && <div className="justify-self-end">{action}</div>}
    </RowGrid>
  );
}

/**
 * Today's occupancy (I-03): its percent and a thin bar, in blues as Inicio's load, never as a
 * warning: past 100 % the bar is full in the brand's solid, and so is its figure.
 */
function Occupancy({ percent, className }: { percent: number; className?: string }) {
  const t = useTranslations("People");
  const format = useFormatter();
  const over = isOverbooked(percent);
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span
        className={cn(
          "text-end text-small whitespace-nowrap tabular-nums",
          percent === 0 ? "text-muted-foreground" : "font-semibold",
          over && "text-brand-text",
        )}
      >
        {t("occupancyToday", { percent: format.number(percent / 100, { style: "percent" }) })}
      </span>
      <Meter percent={percent} />
    </div>
  );
}
