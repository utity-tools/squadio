import {
  CircleDashedIcon,
  GitBranchIcon,
  GitCompareArrowsIcon,
  type LucideIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { MarginFigure, MarginState } from "@/components/projects/margin";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { Button } from "@/components/ui/button";
import { LineCount, LineTabs } from "@/components/ui/line-tabs";
import { CardPanel } from "@/components/ui/panel";
import { StatePanel } from "@/components/ui/state-panel";
import { Link } from "@/i18n/navigation";
import type { Correction } from "@/lib/portfolio/corrections";
import {
  type Inbox as InboxGroups,
  type WaitingAlternative,
  alternativeStake,
  inboxOf,
} from "@/lib/portfolio/inbox";
import {
  type Portfolio,
  type PortfolioProject,
  categoryNames,
  isRange,
  projectMargin,
  shownScenario,
} from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

import { HEAD_IN_TAB } from "./head-in-tab";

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
  const groups = inboxOf(portfolio);
  const { undecided, alternatives, money } = groups;
  const deciding = undecided.length + alternatives.length;
  const decisions = <Decisions groups={groups} portfolio={portfolio} />;

  if (!money) {
    return (
      <CardPanel
        headClassName={HEAD_IN_TAB}
        title={
          <>
            {t("decide")} <LineCount>{deciding}</LineCount>
          </>
        }
      >
        {decisions}
      </CardPanel>
    );
  }

  const tabs = [
    { value: "decide", count: deciding, content: decisions },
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
    <CardPanel headClassName={HEAD_IN_TAB} title={canDecide ? t("title") : t("titleReadOnly")}>
      <LineTabs
        label={canDecide ? t("title") : t("titleReadOnly")}
        defaultValue={tabs.find(({ count }) => count > 0)?.value ?? "decide"}
        className="gap-0"
        listClassName="px-4 pt-3"
        tabs={tabs.map((tab) => ({ ...tab, name: t(tab.value) }))}
      />
    </CardPanel>
  );
}

function Decisions({ groups, portfolio }: { groups: InboxGroups; portfolio: Portfolio }) {
  const t = useTranslations("Dashboard.inbox");
  if (groups.undecided.length + groups.alternatives.length === 0) {
    return <StatePanel scene="done" framed={false} title={t("noDecide")} />;
  }
  const nameOf = categoryNames(portfolio);
  return (
    <Items>
      {[
        ...groups.undecided.map((project) => (
          <UndecidedItem
            key={project.id}
            project={project}
            stake={portfolio.rateAccess && <ProjectStake project={project} nameOf={nameOf} />}
          />
        )),
        ...groups.alternatives.map((waiting) => (
          <AlternativeItem
            key={waiting.scenario.id}
            waiting={waiting}
            stake={portfolio.rateAccess && <AlternativeStake waiting={waiting} nameOf={nameOf} />}
          />
        )),
      ]}
    </Items>
  );
}

function Corrections({ corrections, empty }: { corrections: Correction[]; empty: string }) {
  if (corrections.length === 0) {
    return <p className="px-4 py-3 text-body text-muted-foreground">{empty}</p>;
  }
  return (
    <Items>
      {corrections.map((correction) => (
        <CorrectionItem
          key={`${correction.kind}-${"category" in correction ? correction.category.id : correction.project.id}`}
          correction={correction}
        />
      ))}
    </Items>
  );
}

function Items({ children }: { children: ReactNode[] }) {
  return (
    <ul role="list" className="@container divide-y">
      {children}
    </ul>
  );
}

const DOTS = {
  plain: "bg-muted text-muted-foreground",
  alternative: "bg-alt text-alt-foreground",
  warn: "tint-warn text-status-warn-text",
};

/**
 * One thing waiting (D-08): an icon, what and where, what is at stake with rate access, and the
 * verb that says what is expected, leading to where it is settled.
 */
function Item({
  icon: Icon,
  tone = "plain",
  title,
  detail,
  stake,
  href,
  children,
}: {
  icon: LucideIcon;
  tone?: keyof typeof DOTS;
  title: string;
  detail: string;
  stake?: ReactNode;
  href: string;
  children: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-3 @xl:grid-cols-[2rem_minmax(0,1fr)_auto_7rem]">
      <span
        aria-hidden
        className={cn("grid size-8 shrink-0 place-items-center rounded-full", DOTS[tone])}
      >
        <Icon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-body font-semibold wrap-anywhere">{title}</span>
        <span className="text-small wrap-anywhere text-muted-foreground">{detail}</span>
      </div>
      <div className="col-start-2 text-small tabular-nums @xl:col-start-auto @xl:text-end">
        {stake}
      </div>
      <Button
        asChild
        variant="outline"
        size="sm"
        className="col-start-2 justify-self-start @xl:col-start-auto @xl:justify-self-end"
      >
        <Link href={href}>{children}</Link>
      </Button>
    </li>
  );
}

/** A project's margin, the range of its scenarios', or what it misses. Restricted. */
function ProjectStake({
  project,
  nameOf,
}: {
  project: PortfolioProject;
  nameOf: (id: string) => string;
}) {
  const margin = projectMargin(project, nameOf);
  if (!margin) return null;
  return (
    <div className="flex flex-col gap-1 @xl:items-end">
      <p className="font-semibold whitespace-nowrap">
        <MarginFigure margin={margin} />
      </p>
      {/* A range has no single margin to read a status from: its chip says the worst. */}
      {isRange(margin) && margin.status && <MarginState margin={margin} />}
    </div>
  );
}

/** An alternative's margin, and how much more or less it is than the chosen one's. Restricted. */
function AlternativeStake({
  waiting,
  nameOf,
}: {
  waiting: WaitingAlternative;
  nameOf: (id: string) => string;
}) {
  const t = useTranslations("Dashboard.inbox");
  const { change } = useSummaryFormat();
  const stake = alternativeStake(waiting, nameOf);
  if (!stake) return null;
  const { margin, differenceCents } = stake;
  return (
    <>
      <p className="font-semibold whitespace-nowrap">
        <MarginFigure margin={margin} />
      </p>
      {differenceCents !== null && differenceCents !== 0 && (
        <p
          className={cn(
            "whitespace-nowrap",
            differenceCents > 0 ? "text-status-ok-text" : "text-status-bad-text",
          )}
        >
          {t("difference", { amount: change(differenceCents) })}
        </p>
      )}
    </>
  );
}

function UndecidedItem({ project, stake }: { project: PortfolioProject; stake: ReactNode }) {
  const t = useTranslations("Dashboard.inbox");
  const shown = shownScenario(project);
  // Two or more wait to be compared; one, or none, waits on the project's page.
  const compare = project.scenarios.length > 1;
  return (
    <Item
      icon={GitCompareArrowsIcon}
      title={t("decideTitle", { project: project.name })}
      detail={t("decideDetail", {
        client: project.client,
        count: project.scenarios.length,
        only: shown.state === "only" ? shown.scenario.name : "",
      })}
      stake={stake}
      href={`/projects/${project.id}`}
    >
      {t.rich(compare ? "compareProject" : "openProject", { project: project.name, hidden })}
    </Item>
  );
}

function AlternativeItem({ waiting, stake }: { waiting: WaitingAlternative; stake: ReactNode }) {
  const t = useTranslations("Dashboard.inbox");
  const { project, scenario, chosen } = waiting;
  return (
    <Item
      icon={GitBranchIcon}
      tone="alternative"
      title={t("alternativeTitle", { scenario: scenario.name })}
      detail={t("alternativeDetail", { project: project.name, chosen: chosen.name })}
      stake={stake}
      href={`/scenarios/${scenario.id}`}
    >
      {t.rich("reviewScenario", { scenario: scenario.name, project: project.name, hidden })}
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
