import {
  CircleDashedIcon,
  GitBranchIcon,
  GitCompareArrowsIcon,
  type LucideIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Tabs } from "radix-ui";
import { type ReactNode, useId } from "react";

import { Button } from "@/components/ui/button";
import { Panel, PanelTitle } from "@/components/ui/panel";
import { Link } from "@/i18n/navigation";
import type { Correction } from "@/lib/portfolio/corrections";
import { type Inbox as InboxGroups, type WaitingAlternative, inboxOf } from "@/lib/portfolio/inbox";
import { type Portfolio, type PortfolioProject, shownScenario } from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

const TAB =
  "-mb-px inline-flex items-center gap-1.5 border-b-2 border-transparent px-1 pb-2 text-body font-medium text-muted-foreground transition-colors duration-(--duration-fast) hover:text-foreground data-[state=active]:border-foreground data-[state=active]:text-foreground motion-reduce:transition-none";

const hidden = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>;

type InboxProps = {
  portfolio: Portfolio;
  /** Whether the reader may choose a scenario: the panel says it needs them only then. */
  canDecide: boolean;
};

/**
 * «Te necesita» (ADR 0017; docs/domain.md, "What needs the reader"): what is waiting, in tabs,
 * each item with the one link that leads to settling it. Without rate access there is one group
 * and no tabs, since corrections and warnings are about money (ADR 0005).
 */
export function Inbox({ portfolio, canDecide }: InboxProps) {
  const t = useTranslations("Dashboard.inbox");
  const titleId = useId();
  const groups = inboxOf(portfolio);
  const { undecided, alternatives, money } = groups;
  const deciding = undecided.length + alternatives.length;

  if (!money) {
    return (
      <Panel aria-labelledby={titleId}>
        <PanelTitle id={titleId}>
          {t("decide")} <Count>{deciding}</Count>
        </PanelTitle>
        <Decisions groups={groups} />
      </Panel>
    );
  }

  const tabs = [
    { value: "decide", count: deciding, content: <Decisions groups={groups} /> },
    {
      value: "fix",
      count: money.fixes.length,
      content: <Corrections corrections={money.fixes} empty={t("noFix")} />,
    },
    {
      value: "warn",
      count: money.warnings.length,
      content: <Corrections corrections={money.warnings} empty={t("noWarn")} />,
    },
  ] as const;

  return (
    <Panel aria-labelledby={titleId}>
      <PanelTitle id={titleId}>{canDecide ? t("title") : t("titleReadOnly")}</PanelTitle>
      <Tabs.Root defaultValue={tabs.find(({ count }) => count > 0)?.value ?? "decide"}>
        <Tabs.List
          aria-labelledby={titleId}
          className="flex flex-wrap gap-x-2 gap-y-1 border-b sm:gap-x-5"
        >
          {tabs.map(({ value, count }) => (
            <Tabs.Trigger key={value} value={value} className={TAB}>
              {t(value)} <Count>{count}</Count>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {tabs.map(({ value, content }) => (
          <Tabs.Content key={value} value={value}>
            {content}
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </Panel>
  );
}

function Count({ children }: { children: number }) {
  return (
    <span className="rounded-full bg-foreground/[0.08] px-1.5 text-caption font-medium text-foreground tabular-nums">
      {children}
    </span>
  );
}

function Decisions({ groups }: { groups: InboxGroups }) {
  const t = useTranslations("Dashboard.inbox");
  return (
    <Items empty={t("noDecide")}>
      {[
        ...groups.undecided.map((project) => <UndecidedItem key={project.id} project={project} />),
        ...groups.alternatives.map((waiting) => (
          <AlternativeItem key={waiting.scenario.id} waiting={waiting} />
        )),
      ]}
    </Items>
  );
}

function Corrections({ corrections, empty }: { corrections: Correction[]; empty: string }) {
  return (
    <Items empty={empty}>
      {corrections.map((correction) => (
        <CorrectionItem
          key={`${correction.kind}-${"category" in correction ? correction.category.id : correction.project.id}`}
          correction={correction}
        />
      ))}
    </Items>
  );
}

function Items({ empty, children }: { empty: string; children: ReactNode[] }) {
  if (children.length === 0) return <p className="pt-3 text-body text-muted-foreground">{empty}</p>;
  return <ul className="divide-y">{children}</ul>;
}

const DOTS = {
  plain: "bg-muted text-muted-foreground",
  alternative: "bg-alt text-alt-foreground",
  warn: "tint-warn text-status-warn-text",
};

/** One thing waiting: an icon, what, where, and the one link that leads to it. */
function Item({
  icon: Icon,
  tone = "plain",
  title,
  detail,
  href,
  children,
}: {
  icon: LucideIcon;
  tone?: keyof typeof DOTS;
  title: string;
  detail: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span
        aria-hidden
        className={cn("grid size-7 shrink-0 place-items-center rounded-full", DOTS[tone])}
      >
        <Icon className="size-3.5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-body font-semibold wrap-anywhere">{title}</span>
        <span className="text-small wrap-anywhere text-muted-foreground">{detail}</span>
      </div>
      <Button asChild variant="outline" size="sm" className="shrink-0">
        <Link href={href}>{children}</Link>
      </Button>
    </li>
  );
}

function UndecidedItem({ project }: { project: PortfolioProject }) {
  const t = useTranslations("Dashboard.inbox");
  const shown = shownScenario(project);
  return (
    <Item
      icon={GitCompareArrowsIcon}
      title={t("decideTitle", { project: project.name })}
      detail={t("decideDetail", {
        client: project.client,
        count: project.scenarios.length,
        only: shown.state === "only" ? shown.scenario.name : "",
      })}
      href={`/projects/${project.id}`}
    >
      {t.rich("openProject", { project: project.name, hidden })}
    </Item>
  );
}

function AlternativeItem({ waiting }: { waiting: WaitingAlternative }) {
  const t = useTranslations("Dashboard.inbox");
  const { project, scenario, chosen } = waiting;
  return (
    <Item
      icon={GitBranchIcon}
      tone="alternative"
      title={t("alternativeTitle", { scenario: scenario.name })}
      detail={t("alternativeDetail", { project: project.name, chosen: chosen.name })}
      href={`/scenarios/${scenario.id}`}
    >
      {t.rich("openScenario", { scenario: scenario.name, project: project.name, hidden })}
    </Item>
  );
}

/** One correction: what is missing or wrong, where, and where to fix it. */
function CorrectionItem({ correction }: { correction: Correction }) {
  const t = useTranslations("Dashboard.corrections");
  const inbox = useTranslations("Dashboard.inbox");
  const { first, more } = correction;
  const place = { project: first.project.name, scenario: first.name };
  const where = more > 0 ? t("whereMore", { ...place, count: more }) : t("where", place);
  const warning = correction.kind === "budgetCapExceeded";
  // The price and the planned period are set on the project.
  const onProject = correction.kind === "missingPrice" || correction.kind === "missingPeriod";

  return (
    <Item
      icon={warning ? TriangleAlertIcon : CircleDashedIcon}
      tone={warning ? "warn" : "plain"}
      title={
        "category" in correction
          ? t(correction.kind, { category: correction.category.name })
          : correction.kind === "budgetCapExceeded"
            ? t("budgetCapExceeded")
            : t(correction.kind, { project: correction.project.name })
      }
      detail={t("detail", { where, consequence: t(`consequences.${correction.kind}`) })}
      href={onProject ? `/projects/${correction.project.id}` : `/scenarios/${first.id}`}
    >
      {onProject
        ? inbox.rich("openProject", { project: correction.project.name, hidden })
        : inbox.rich("openScenario", { ...place, hidden })}
    </Item>
  );
}
