import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { PageBar } from "./page-bar";

// The outlines of the pages about the organization, as their Suspense fallbacks (audit of
// 2026-12-11, R-01). What is known already, the title above all, reads from the start; the rest is
// its shape in its place, laid out as the page lays it out, so little moves when it arrives. How
// many rows there will be is not known: each list draws a usual number of them.

/** Says once, for screen readers, that the page is loading. */
function LoadingStatus() {
  const t = useTranslations("Shell");
  return (
    <p role="status" className="sr-only">
      {t("loading")}
    </p>
  );
}

/** What a line of text takes, with a thinner bar in it: the box keeps the line's height. */
function Line({ className, box = "h-5" }: { className: string; box?: string }) {
  return (
    <div className={cn("flex min-w-0 items-center", box)}>
      <Skeleton className={cn("h-2.5 max-w-full rounded-full", className)} />
    </div>
  );
}

const rows = (count: number, row: ReactNode) =>
  Array.from({ length: count }, (_, index) => <div key={index}>{row}</div>);

/** A card with its head, as `CardPanel`. */
function CardOutline({
  className,
  headClassName,
  children,
}: {
  className?: string;
  headClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0 overflow-hidden rounded-xl border bg-card", className)}>
      <div className={cn("flex min-h-14 items-center border-b px-4 py-2", headClassName)}>
        <Line box="h-6" className="w-28" />
      </div>
      {children}
    </div>
  );
}

/** A project's or a person's row: narrow, what stands at its end goes below. */
function ListRowOutline({ end }: { end: ReactNode }) {
  return (
    <div className="@container">
      <div className="flex gap-x-4 px-4 py-3 @2xl:items-center">
        <Skeleton className="size-4 shrink-0 rounded-sm max-sm:mt-0.5" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 @2xl:flex-row @2xl:items-center @2xl:gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <Line className="w-44" />
            <Line className="w-32" />
          </div>
          {end}
        </div>
      </div>
    </div>
  );
}

const projectRow = (
  <ListRowOutline
    end={
      <>
        <div className="@2xl:w-48">
          <Line className="w-28" />
        </div>
        <div className="@2xl:flex @2xl:w-44 @2xl:justify-end">
          <Line className="w-24" />
        </div>
      </>
    }
  />
);

const personRow = (
  <ListRowOutline
    end={
      <div className="flex flex-col gap-1.5 @2xl:w-28">
        <div className="flex justify-end">
          <Line className="w-16" />
        </div>
        <Skeleton className="h-1.5 w-full rounded-full" />
      </div>
    }
  />
);

/** One thing waiting for the reader: narrow, its button goes below. */
const inboxRow = (
  <div className="flex gap-4 px-4 py-3 @xl:items-center">
    <Skeleton className="size-8 shrink-0 rounded-full" />
    <div className="flex min-w-0 flex-1 flex-col gap-2 @xl:flex-row @xl:items-center @xl:gap-4">
      <div className="flex min-w-0 flex-1 flex-col">
        <Line className="w-56" />
        <Line className="w-40" />
      </div>
      <Skeleton className="h-8 w-24 shrink-0" />
    </div>
  </div>
);

/** A list as `FilterList` draws it: the search, then the box with its header and its rows. */
function ListOutline({ row }: { row: ReactNode }) {
  return (
    <div className="@container flex flex-col gap-4">
      <Skeleton className="h-9 w-full" />
      <div className="overflow-hidden rounded-lg border">
        {/* The tabs and the menus: one line at a desk, about three on a phone. */}
        <div className="flex min-h-28 flex-col justify-around border-b bg-subtle px-4 py-1.5 @2xl:min-h-10 @2xl:flex-row @2xl:items-center @2xl:justify-start @2xl:gap-4 pointer-coarse:min-h-38 @2xl:pointer-coarse:min-h-14">
          <Line className="w-40" />
          <Line className="w-32" />
          <Line className="w-24" />
        </div>
        <div className="divide-y">{rows(6, row)}</div>
      </div>
    </div>
  );
}

/** A titled section of settings, as `SettingsSection`. */
function SettingsOutline({ count, described }: { count: number; described?: boolean }) {
  return (
    <div className="@container flex w-full min-w-0 flex-col gap-3">
      <Line box="h-lh text-title" className="w-32" />
      <div className="divide-y rounded-lg border">
        {rows(
          count,
          <div className="flex flex-col gap-3 px-4 py-4 @lg:flex-row @lg:items-center @lg:gap-6">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <Line className="w-40" />
              {described && <Line className="w-56" />}
            </div>
            <Skeleton className="h-8 w-28 shrink-0" />
          </div>,
        )}
      </div>
    </div>
  );
}

/** Inicio: its figures, what needs the reader and the projects, with today's occupancy beside. */
export function HomeLoading() {
  const t = useTranslations("Dashboard");
  return (
    <>
      <LoadingStatus />
      {/* The day is not known yet: its line is kept. */}
      <PageBar
        crumbs={[{ label: t("title") }]}
        title={t("title")}
        subtitle={
          <span
            aria-hidden
            data-slot="skeleton"
            className="inline-block h-2.5 w-56 max-w-full rounded-full bg-muted motion-safe:animate-pulse"
          />
        }
      />
      <div aria-hidden className="@container/home flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-2 @3xl/home:grid-cols-4 @3xl/home:gap-4">
          {rows(
            4,
            <div className="flex min-h-24 flex-col justify-between rounded-xl border bg-card p-3 @3xl/home:p-4">
              <Skeleton className="h-6 w-10" />
              <Line className="w-24" />
            </div>,
          )}
        </div>
        <div className="flex flex-col gap-4 @3xl/home:flex-row @3xl/home:flex-wrap @3xl/home:items-start @3xl/home:gap-6">
          {/* Narrow, the sections are tabs, and the first one is open. */}
          <div className="flex gap-4 border-b pb-2 @3xl/home:hidden pointer-coarse:min-h-11">
            <Line className="w-20" />
            <Line className="w-20" />
            <Line className="w-20" />
          </div>
          <div className="flex min-w-0 flex-col gap-6 @3xl/home:flex-[2_1_min(35rem,100%)]">
            <CardOutline headClassName="hidden @3xl/home:flex">
              <div className="flex gap-4 border-b px-4 pt-3 pb-2 pointer-coarse:min-h-14">
                <Line className="w-20" />
                <Line className="w-20" />
              </div>
              <div className="@container divide-y">{rows(4, inboxRow)}</div>
            </CardOutline>
            <CardOutline className="hidden @3xl/home:block">
              <div className="divide-y">{rows(5, projectRow)}</div>
            </CardOutline>
          </div>
          <CardOutline className="hidden @3xl/home:block @3xl/home:flex-[1_1_18.75rem]">
            <div className="divide-y">
              {rows(
                5,
                <div className="flex flex-col gap-1.5 px-4 py-3">
                  <Line className="w-32" />
                  <Skeleton className="h-1.5 w-full rounded-full" />
                </div>,
              )}
            </div>
          </CardOutline>
        </div>
      </div>
    </>
  );
}

export function ProjectsLoading() {
  const t = useTranslations("Projects");
  return (
    <>
      <LoadingStatus />
      <PageBar crumbs={[{ label: t("title") }]} title={t("title")} />
      <div aria-hidden>
        <ListOutline row={projectRow} />
      </div>
    </>
  );
}

export function PeopleLoading() {
  const t = useTranslations("People");
  return (
    <div className="flex flex-col gap-4">
      <LoadingStatus />
      <PageBar crumbs={[{ label: t("title") }]} title={t("title")} subtitle={t("description")} />
      <div aria-hidden>
        <ListOutline row={personRow} />
      </div>
    </div>
  );
}

/** The import as it starts: where one is, the box for the file and its template. */
export function ImportLoading() {
  const t = useTranslations("Import");
  return (
    <>
      <LoadingStatus />
      <PageBar crumbs={[{ label: t("crumb") }]} title={t("title")} />
      <div aria-hidden className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="lg:w-60 lg:shrink-0">
          <div className="rounded-lg border px-4 py-3 lg:hidden">
            <Line className="w-48" />
            <Line className="w-24" />
          </div>
          {/* The two files, each with its three steps. */}
          <div className="divide-y rounded-lg border max-lg:hidden">
            {rows(
              2,
              <div className="flex flex-col gap-2 p-4">
                <Line className="w-24" />
                {rows(
                  3,
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-6 shrink-0 rounded-full" />
                    <Line className="w-28" />
                  </div>,
                )}
              </div>,
            )}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-input bg-subtle px-4 py-4">
            <Skeleton className="size-5" />
            <div className="flex w-full flex-col items-center gap-0.5">
              <Line className="w-56" />
              <Line className="w-40" />
            </div>
            <Skeleton className="h-8 w-28" />
          </div>
          <div className="flex flex-col gap-2">
            <Line className="w-64" />
            <Line className="w-96" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * The organization's settings. Only the account knows its name, the page's title: until then a shape
 * holds its place, and screen readers get what the page is.
 */
export function OrganizationLoading() {
  const t = useTranslations("Organization");
  return (
    <div className="flex w-full max-w-settings flex-col gap-8">
      <LoadingStatus />
      <h1 className="sr-only">{t("title")}</h1>
      <div aria-hidden className="contents">
        <div className="@container">
          <Line box="h-lh text-title @xl:text-page" className="h-5 w-64 rounded-md" />
        </div>
        <SettingsOutline count={1} />
        <div className="flex flex-col gap-3">
          <Line box="h-lh text-title" className="w-28" />
          <div className="flex flex-col gap-4">
            {rows(
              3,
              <div className="flex flex-col gap-1">
                <Line className="w-56" />
                <div className="ps-4">
                  <Line className="w-32" />
                </div>
              </div>,
            )}
          </div>
        </div>
        <SettingsOutline count={2} described />
      </div>
    </div>
  );
}

export function MembersLoading() {
  const t = useTranslations("Members");
  const organization = useTranslations("Organization");
  return (
    <div className="flex w-full max-w-settings flex-col gap-8">
      <LoadingStatus />
      <PageBar
        crumbs={[{ label: organization("title"), href: "/organization" }, { label: t("title") }]}
        title={t("title")}
      />
      <div aria-hidden>
        <SettingsOutline count={3} />
      </div>
    </div>
  );
}
