"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { MouseEvent } from "react";

import type { HomeFigures } from "@/lib/portfolio/home";
import { cn } from "@/lib/utils";

import type { HomeSection } from "./home-sections";
import { TO_FIX_ID } from "./to-fix-id";

type HomeGlanceProps = {
  figures: HomeFigures;
  /** Where a section is without a script: the page with its tab open. */
  hrefOf: (section: HomeSection) => string;
  /** Opens a section in the page, or shows where it is; with an id, that part of it. */
  onOpen: (section: HomeSection, id?: string) => void;
};

/**
 * What Inicio opens with (docs/domain.md, "Inicio at a glance"): a few figures, each a way to the
 * section that explains it. Without rate access there are no restricted ones, not even their names.
 */
export function HomeGlance({ figures, hrefOf, onOpen }: HomeGlanceProps) {
  const t = useTranslations("Dashboard.glance");
  const format = useFormatter();
  const { deciding, money, projects, withChosen, activePeople, busiest } = figures;
  const to = (section: HomeSection, id?: string) => ({
    href: id ? `${hrefOf(section)}#${id}` : hrefOf(section),
    onClick: (event: MouseEvent) => {
      // A new tab or window is the browser's to open.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onOpen(section, id);
    },
  });

  return (
    <ul
      role="list"
      aria-label={t("label")}
      className="grid grid-cols-2 gap-2 @3xl/home:auto-cols-fr @3xl/home:grid-flow-col @3xl/home:grid-cols-none @3xl/home:gap-4"
    >
      <Figure {...to("inbox")} value={format.number(deciding)} label={t("deciding")} />
      {money ? (
        <>
          <Figure
            // With nothing to fix there is no such group.
            {...to("inbox", money.fixing > 0 ? TO_FIX_ID : undefined)}
            value={format.number(money.fixing)}
            label={t("fixing")}
            warn={money.fixing > 0}
          />
          <Figure
            {...to("projects")}
            value={format.number(money.underTarget)}
            label={t("underTarget", { count: money.underTarget })}
            warn={money.underTarget > 0}
          />
        </>
      ) : (
        <>
          <Figure
            {...to("projects")}
            value={t("ofTotal", { count: withChosen, total: projects })}
            label={t("chosen", { count: withChosen })}
          />
          <Figure
            // Who is active has no section without occupancy: the first one stands in for it.
            {...to(busiest ? "occupancy" : "inbox")}
            value={format.number(activePeople)}
            label={t("people", { count: activePeople })}
          />
        </>
      )}
      {busiest && (
        <Figure
          {...to("occupancy")}
          value={format.number(busiest.percent / 100, { style: "percent" })}
          label={t("busiest", { category: busiest.category.name })}
          percent={busiest.percent}
        />
      )}
    </ul>
  );
}

type FigureProps = {
  href: string;
  onClick: (event: MouseEvent) => void;
  value: string;
  label: string;
  /** Something is wrong: in amber. */
  warn?: boolean;
  /** Draws it as a bar too, full past 100. */
  percent?: number;
};

function Figure({ href, onClick, value, label, warn = false, percent }: FigureProps) {
  return (
    <li className="min-w-0">
      <a
        href={href}
        onClick={onClick}
        className="flex h-full min-h-24 flex-col justify-between gap-2 rounded-xl border bg-card p-3 text-card-foreground transition-colors duration-(--duration-fast) ease-snappy hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none @3xl/home:p-4"
      >
        <span
          className={cn(
            "font-heading text-page font-semibold whitespace-nowrap tabular-nums",
            warn && "text-status-warn-text",
          )}
        >
          {value}
        </span>{" "}
        <span className="flex flex-col gap-1.5">
          <span className="text-small text-muted-foreground">{label}</span>
          {percent !== undefined && (
            <span aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
              <span
                className={cn(
                  "block h-full rounded-full",
                  percent > 100 ? "bg-brand-solid" : "bg-brand/45",
                )}
                style={{ width: `${Math.min(percent, 100)}%` }}
              />
            </span>
          )}
        </span>
      </a>
    </li>
  );
}
