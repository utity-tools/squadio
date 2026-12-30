"use client";

import { ArrowUpDownIcon, UploadIcon, ListFilterIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";

import { PageBar } from "@/components/shell/page-bar";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FilterList, useListQuery } from "@/components/ui/filter-list";
import { InfoTip } from "@/components/ui/info-tip";
import { StatePanel } from "@/components/ui/state-panel";
import { useToast } from "@/components/ui/toast";
import { Link } from "@/i18n/navigation";
import {
  PEOPLE_ORDERS,
  type PeopleQuery,
  browsePeople,
  peopleQuery,
  peopleQueryString,
} from "@/lib/lists/people";
import type { ListedPerson } from "@/lib/people/person-form";
import type { SmallCategory } from "@/lib/rates/small-categories";

import { PersonRow } from "./person-row";
import { PersonSheet, type SavePersonAction } from "./person-sheet";

type PeopleListProps = {
  /** By name, with how busy each one is today. */
  people: readonly ListedPerson[];
  /** The organization's categories, by name. */
  categories: readonly { id: string; name: string }[];
  /** Config's weekly hours, which a new person starts with. */
  defaultWeeklyHours: number;
  /** With rate access, the pending categories and rule j's small ones; null without it. */
  rates: { pending: readonly string[]; small: readonly SmallCategory[] } | null;
  /** Only a signed-in member with rate access may write people (docs/domain.md, Person). */
  action: SavePersonAction | null;
};

const ALL = "all";

/**
 * The organization's people (board 07) as ADR 0017's list, GitHub's issues: the title with its
 * count and the actions at its right, a search, then one bordered box whose header holds the tabs
 * (active, free today, over 100 %, inactive, as GitHub's open and closed), a category filter and
 * the order; one row per person: category, area, weekly hours and today's occupancy. Never a
 * salary. With rate access a person of a category with 1 or 2 active people carries rule j's
 * warning. The search, tab, category and order live in the URL.
 */
export function PeopleList({
  people,
  categories,
  defaultWeeklyHours,
  rates,
  action,
}: PeopleListProps) {
  const t = useTranslations("People");
  const say = useToast();
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const locale = useLocale();
  const read = useCallback(
    (query: URLSearchParams) => peopleQuery(query, new Set(categories.map(({ id }) => id))),
    [categories],
  );
  const [query, setQuery] = useListQuery(read, peopleQueryString);
  const small = new Set(rates?.small.map((category) => category.categoryId));
  const sheetRates = rates && { pending: rates.pending, headcount: people };
  const canAdd = action && categories.length > 0;
  const { tabs, shown } = browsePeople(people, names, query, locale);

  const sheet = (person?: ListedPerson) =>
    action && (
      <PersonSheet
        action={action}
        categories={categories}
        rates={sheetRates}
        defaultWeeklyHours={defaultWeeklyHours}
        person={person}
        onSaved={(name) => say({ tone: "done", text: t("saved", { name }) })}
      />
    );

  const change = (next: Partial<PeopleQuery>) => setQuery({ ...query, ...next });

  return (
    <div className="flex flex-col gap-4">
      <PageBar
        crumbs={[{ label: t("title") }]}
        title={
          <span className="flex flex-wrap items-baseline gap-x-2">
            {t("title")}
            <span className="text-heading font-normal text-muted-foreground">
              {t("count", { count: people.length })}
            </span>
          </span>
        }
        subtitle={t("description")}
        actions={
          action && (
            <>
              {/* ADR 0016: or bring them all from a spreadsheet; it creates a missing category. */}
              <Link
                href={{ pathname: "/import", query: { file: "people" } }}
                className={buttonVariants({ variant: "outline" })}
              >
                <UploadIcon aria-hidden="true" />
                {t("import")}
              </Link>
              {canAdd && sheet()}
            </>
          )
        }
      />

      {people.length === 0 ? (
        <StatePanel
          scene="people"
          title={t("empty")}
          text={categories.length === 0 && t("needsCategory")}
        />
      ) : (
        <FilterList
          searchLabel={t("list.search")}
          search={query.search}
          onSearch={(search) => setQuery({ ...query, search }, "replace")}
          tabsLabel={t("list.tabs.label")}
          tabs={tabs.map(({ tab, count }) => ({ tab, count, label: t(`list.tabs.${tab}`) }))}
          tab={query.tab}
          onTab={(tab) => change({ tab })}
          menus={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <ListFilterIcon aria-hidden />
                    {query.category === null
                      ? t("list.category.label")
                      : t("list.category.chosen", { category: names.get(query.category) ?? "" })}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>{t("list.category.title")}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={query.category ?? ALL}
                    onValueChange={(value) => change({ category: value === ALL ? null : value })}
                  >
                    <DropdownMenuRadioItem value={ALL}>
                      {t("list.category.all")}
                    </DropdownMenuRadioItem>
                    <DropdownMenuSeparator />
                    {categories.map((category) => (
                      <DropdownMenuRadioItem key={category.id} value={category.id}>
                        {category.name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <ArrowUpDownIcon aria-hidden />
                    {t("list.sort.label", { order: t(`list.sort.${query.order}`) })}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>{t("list.sort.title")}</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={query.order}
                    onValueChange={(value) => {
                      const order = PEOPLE_ORDERS.find((o) => o === value);
                      if (order) change({ order });
                    }}
                  >
                    {PEOPLE_ORDERS.map((order) => (
                      <DropdownMenuRadioItem key={order} value={order}>
                        {t(`list.sort.${order}`)}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
          label={t("title")}
          rows={shown.map((person) => (
            <li key={person.id}>
              <PersonRow
                person={person}
                category={names.get(person.categoryId)}
                small={small.has(person.categoryId)}
                action={sheet(person)}
              />
            </li>
          ))}
          status={t("list.count", { count: shown.length })}
          empty={{
            title: t("list.none.title"),
            description: t("list.none.description"),
            clear: t("list.none.clear"),
          }}
          onClear={() => setQuery(read(new URLSearchParams()))}
        />
      )}
      <p className="flex items-center gap-1.5 text-small text-muted-foreground">
        <InfoTip label={t("occupancyInfo")} title={t("columns.occupancy")}>
          {t("occupancyNote")}
        </InfoTip>
        {t("openRoles")}
      </p>
    </div>
  );
}
