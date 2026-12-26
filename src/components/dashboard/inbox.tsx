import {
  CircleDashedIcon,
  GitBranchIcon,
  GitCompareArrowsIcon,
  type LucideIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

import { MarginFigure, MarginState } from "@/components/projects/margin";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { Button } from "@/components/ui/button";
import { LineCount } from "@/components/ui/line-tabs";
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
  type ProjectMargin,
  categoryNames,
  isRange,
  projectMargin,
  shownScenario,
} from "@/lib/portfolio/portfolio";
import { cn } from "@/lib/utils";

import { HEAD_IN_TAB, HEARD_IN_TAB, TITLE_IN_TAB } from "./head-in-tab";
import { TO_FIX_ID } from "./to-fix-id";

const hidden = (chunks: ReactNode) => <span className="sr-only">{chunks}</span>;

type InboxProps = {
  portfolio: Portfolio;
  /** Whether the reader may choose a scenario: the panel says it needs them only then. */
  canDecide: boolean;
};

/**
 * «Te necesita» (ADR 0017; docs/domain.md, "What needs the reader"): what is waiting, in groups one
 * under the other, each item with the one link that leads to settling it. A group with nothing is
 * left out, except what is left to decide, which says so. Without rate access that is the only
 * group, so the card takes its name: corrections and warnings are about money (ADR 0005).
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

  return (
    <CardPanel
      headClassName={HEARD_IN_TAB}
      titleClassName={TITLE_IN_TAB}
      title={canDecide ? t("title") : t("titleReadOnly")}
    >
      <Group name={t("decide")} count={deciding}>
        {decisions}
      </Group>
      {money.fixes.length > 0 && (
        <Group id={TO_FIX_ID} name={t("fix")} count={money.fixes.length}>
          <Corrections corrections={money.fixes} />
        </Group>
      )}
      {money.warnings.length > 0 && (
        <Group
          id={money.fixes.length > 0 ? undefined : TO_FIX_ID}
          name={t("warn")}
          count={money.warnings.length}
        >
          <Corrections corrections={money.warnings} />
        </Group>
      )}
    </CardPanel>
  );
}

function Group({
  id,
  name,
  count,
  children,
}: {
  id?: string;
  name: string;
  count: number;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <div
      id={id}
      role="group"
      aria-labelledby={titleId}
      // Its figure gives it the focus, as a card's does: inside, since the card clips what is out.
      className="outline-ring not-last:border-b last:rounded-b-xl focus:outline-2 focus:-outline-offset-2"
    >
      <h3 id={titleId} className="border-b bg-subtle px-4 py-2 text-small font-semibold">
        {name} <LineCount>{count}</LineCount>
      </h3>
      {children}
    </div>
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
            margin={portfolio.rateAccess ? projectMargin(project, nameOf) : null}
          />
        )),
        ...groups.alternatives.map((waiting) => (
          <AlternativeItem
            key={waiting.scenario.id}
            waiting={waiting}
            stake={portfolio.rateAccess ? alternativeStake(waiting, nameOf) : null}
          />
        )),
      ]}
    </Items>
  );
}

function Corrections({ corrections }: { corrections: Correction[] }) {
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
 * verb that says what is expected, leading to where it is settled. Narrow, its state goes over its
 * title; from `@xl`, under what is at stake, at the row's end.
 */
function Item({
  icon: Icon,
  tone = "plain",
  title,
  detail,
  state,
  stake,
  href,
  children,
}: {
  icon: LucideIcon;
  tone?: keyof typeof DOTS;
  title: string;
  detail: string;
  /** Its margin's status, or that it is pending: a chip. */
  state?: ReactNode;
  stake?: ReactNode;
  href: string;
  children: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-3 @xl:grid-cols-[2rem_minmax(0,1fr)_auto_7rem] @xl:gap-y-1">
      <span
        aria-hidden
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full @xl:row-span-2",
          state && "row-span-2",
          DOTS[tone],
        )}
      >
        <Icon className="size-4" />
      </span>
      {state && (
        <div
          className={cn(
            "col-start-2 flex @xl:col-start-3 @xl:justify-self-end",
            stake ? "@xl:row-start-2 @xl:self-start" : "@xl:row-span-2 @xl:row-start-1",
          )}
        >
          {state}
        </div>
      )}
      <div className="col-start-2 flex min-w-0 flex-col @xl:row-span-2 @xl:row-start-1">
        <span className="text-body font-semibold wrap-anywhere">{title}</span>
        <span className="text-small wrap-anywhere text-muted-foreground">{detail}</span>
      </div>
      {/* Narrow, what is at stake and the verb share a line, or two where they do not fit. */}
      <div className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-2 @xl:contents">
        {stake && (
          <div
            className={cn(
              "text-small tabular-nums @xl:col-start-3 @xl:row-start-1 @xl:text-end",
              state ? "@xl:self-end" : "@xl:row-span-2",
            )}
          >
            {stake}
          </div>
        )}
        <Button
          asChild
          variant="outline"
          size="sm"
          className="ms-auto @xl:col-start-4 @xl:row-span-2 @xl:row-start-1 @xl:justify-self-end"
        >
          <Link href={href}>{children}</Link>
        </Button>
      </div>
    </li>
  );
}

/** A margin's two places in an item: its figure, and its state as a chip. Restricted. */
function placesOf(margin: ProjectMargin | null): { state?: ReactNode; figure?: ReactNode } {
  if (!margin) return {};
  const shown = <MarginFigure margin={margin} />;
  const figure = <p className="font-semibold whitespace-nowrap">{shown}</p>;
  // A range has no single margin to read a status from: its chip says the worst.
  if (isRange(margin)) return { figure, state: margin.status && <MarginState margin={margin} /> };
  // A pending margin has no figure: «Pendiente» is its state.
  return typeof margin.netMarginCents === "number" ? { figure } : { state: shown };
}

/** How much more or less an alternative's margin is than the chosen one's. Restricted. */
function Difference({ cents }: { cents: number }) {
  const t = useTranslations("Dashboard.inbox");
  const { change } = useSummaryFormat();
  return (
    <p
      className={cn(
        "whitespace-nowrap",
        cents > 0 ? "text-status-ok-text" : "text-status-bad-text",
      )}
    >
      {t("difference", { amount: change(cents) })}
    </p>
  );
}

function UndecidedItem({
  project,
  margin,
}: {
  project: PortfolioProject;
  /** Null without rate access, or without scenarios. */
  margin: ProjectMargin | null;
}) {
  const t = useTranslations("Dashboard.inbox");
  const { state, figure } = placesOf(margin);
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
      state={state}
      stake={figure}
      href={`/projects/${project.id}`}
    >
      {t.rich(compare ? "compareProject" : "openProject", { project: project.name, hidden })}
    </Item>
  );
}

function AlternativeItem({
  waiting,
  stake,
}: {
  waiting: WaitingAlternative;
  /** Null without rate access. */
  stake: ReturnType<typeof alternativeStake>;
}) {
  const t = useTranslations("Dashboard.inbox");
  const { state, figure } = placesOf(stake && stake.margin);
  const { project, scenario, chosen } = waiting;
  return (
    <Item
      icon={GitBranchIcon}
      tone="alternative"
      title={t("alternativeTitle", { scenario: scenario.name })}
      detail={t("alternativeDetail", { project: project.name, chosen: chosen.name })}
      state={state}
      stake={
        figure && (
          <>
            {figure}
            {!!stake?.differenceCents && <Difference cents={stake.differenceCents} />}
          </>
        )
      }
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
