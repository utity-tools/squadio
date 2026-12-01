"use client";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FolderIcon,
  HouseIcon,
  LogOutIcon,
  MenuIcon,
  UsersIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AccountMenuView } from "@/components/account/account-status";
import { Logo } from "@/components/brand/logo";
import { SidebarLink, SidebarRows } from "@/components/shell/app-sidebar";
import { DemoOrganization, OrganizationMenu } from "@/components/shell/organization-switcher";
import { ShellPlacement } from "@/components/shell/placement";
import { SidebarScopeProvider } from "@/components/shell/sidebar-tip";
import { Button } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { pagePath } from "@/lib/design-system/site-index";
import { cn } from "@/lib/utils";

import { Doc, Sample } from "./doc";

const useSay = () => useTranslations("DesignSystem.samples.navigation");
type Say = ReturnType<typeof useSay>;

// ---------------------------------------------------------------- navigation

const sectionsOf = (t: Say) =>
  [
    [HouseIcon, t("home")],
    [FolderIcon, t("projects")],
    [UsersIcon, t("people")],
  ] as const;

function Side({ start, at }: { start: "expanded" | "collapsed"; at: string }) {
  const t = useSay();
  const shell = useTranslations("Shell");
  const [state, setState] = useState(start);
  return (
    <div data-sidebar-sample={state}>
      <div className="flex h-112 w-58 flex-col gap-2 rounded-lg border bg-background px-2 py-3 sidebar-folded:w-14">
        <SidebarScopeProvider scope={state}>
          <ShellPlacement value="sidebar">
            <SidebarRows
              label={`${shell("sections")} · ${t(start === "expanded" ? "open" : "folded")}`}
              onFold={(folded) => setState(folded ? "collapsed" : "expanded")}
              top={
                <span className="p-2">
                  <Logo className="sidebar-folded:[&>span]:hidden" />
                </span>
              }
              bottom={
                <>
                  <Organizations />
                  <AccountMenuView
                    account={LUCIA}
                    signOut={nothing}
                    pending={false}
                    failed={false}
                  />
                </>
              }
            >
              {(["home", "projects", "people"] as const).map((section) => (
                <SidebarLink
                  key={section}
                  href={pagePath("navigation")}
                  icon={section}
                  label={t(section)}
                  current={section === at}
                />
              ))}
            </SidebarRows>
          </ShellPlacement>
        </SidebarScopeProvider>
      </div>
    </div>
  );
}

const LUCIA = { name: "Lucía Ferrer", email: "lucia@ejemplo.test" };
const nothing = () => {};

/** The switcher, over two organizations that are not there: choosing one only marks it. */
function Organizations() {
  const t = useSay();
  const [active, setActive] = useState("north");
  return (
    <OrganizationMenu
      organizations={[
        { id: "north", name: t("northConsulting"), example: false },
        { id: "south", name: t("southStudio"), example: false },
      ]}
      activeId={active}
      settingsHref={pagePath("navigation")}
      onChoose={setActive}
    />
  );
}

export function Sidebar() {
  const t = useSay();
  return (
    <Doc id="sidebar">
      <div className="flex flex-wrap gap-6">
        <Sample name={t("open")}>
          <Side start="expanded" at="home" />
        </Sample>
        <Sample name={t("folded")}>
          <Side start="collapsed" at="projects" />
        </Sample>
      </div>
    </Doc>
  );
}

export function Crumbs() {
  const t = useSay();
  return (
    <Doc id="breadcrumbs">
      <div className="flex flex-wrap gap-12">
        <Sample name={t("desktop")}>
          <ol className="flex items-center gap-1.5 text-small text-muted-foreground">
            {[t("projects"), t("customerPortal"), "Plan A"].map((name, index) => (
              <li key={name} className="flex items-center gap-1.5">
                {index > 0 && <ChevronRightIcon aria-hidden className="size-4" />}
                {index < 2 ? (
                  <a
                    href="#breadcrumbs"
                    className="rounded-sm hover:text-foreground hover:underline"
                  >
                    {name}
                  </a>
                ) : (
                  <span
                    aria-current="page"
                    className="rounded-md tint-brand px-2 py-0.5 font-semibold text-brand-text"
                  >
                    {name}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </Sample>
        <Sample name={t("phone")}>
          <a
            href="#breadcrumbs"
            className="flex min-h-11 items-center gap-1.5 text-body text-muted-foreground"
          >
            <ChevronLeftIcon aria-hidden className="size-4" />
            {t("customerPortal")}
          </a>
        </Sample>
        <Sample name={t("longName")}>
          <p className="flex w-72 items-center gap-1.5 text-small text-muted-foreground">
            <span className="shrink-0">{t("projects")}</span>
            <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
            <span
              aria-current="page"
              className="truncate rounded-md tint-brand px-2 py-0.5 font-semibold text-brand-text"
            >
              {t("migrationOfThe2027Booking")}
            </span>
          </p>
        </Sample>
      </div>
    </Doc>
  );
}

export function Mobile() {
  const t = useSay();
  return (
    <Doc id="phone-menu">
      <div className="flex flex-wrap items-start gap-8">
        <Sample name={t("barAndMenuOnA")}>
          <div className="w-80 max-w-full overflow-hidden rounded-lg border">
            <div className="flex h-14 items-center gap-3 border-b px-4">
              <Logo wordmark="from-sm" />
              <span className="flex-1 truncate text-body text-muted-foreground">
                {t("projects")}
              </span>
              <Button size="icon" variant="ghost" aria-label={t("menu")}>
                <MenuIcon />
              </Button>
            </div>
            <div className="flex flex-col gap-1 p-2">
              {sectionsOf(t).map(([Icon, name], index) => (
                <span
                  key={name}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-md px-3 text-body",
                    index === 1 && "bg-selected font-semibold text-selected-foreground",
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                  {name}
                </span>
              ))}
            </div>
            <div className="flex flex-col gap-1 border-t p-2">
              <span className="flex min-h-11 items-center px-3 text-body">
                {t("northConsulting")}
              </span>
              <span className="flex min-h-11 items-center px-3 text-body">Lucía Ferrer</span>
            </div>
          </div>
        </Sample>
        <Sample name={t("accountMenu")}>
          <div className="flex w-72 flex-col rounded-lg border bg-popover p-1 shadow-lg">
            <div className="px-2 py-2">
              <p className="text-body font-semibold">Lucía Ferrer</p>
              <p className="text-small text-muted-foreground">lucia@ejemplo.test</p>
            </div>
            {(
              [
                [t("theme"), [t("system"), t("light"), t("dark")]],
                [t("language"), ["Español", "English"]],
              ] as const
            ).map(([name, options]) => (
              <div key={name} className="flex flex-col gap-2 border-t px-2 py-3">
                <p className="text-small text-muted-foreground">{name}</p>
                <Segmented aria-label={name} defaultValue={options[0]}>
                  {options.map((option) => (
                    <SegmentedItem key={option} value={option}>
                      {option}
                    </SegmentedItem>
                  ))}
                </Segmented>
              </div>
            ))}
            <button
              type="button"
              className="flex min-h-9 items-center gap-3 border-t px-2 text-body hover:bg-muted pointer-coarse:min-h-11"
            >
              <LogOutIcon aria-hidden className="size-4" />
              {t("signOut")}
            </button>
          </div>
        </Sample>
      </div>
    </Doc>
  );
}

export function Organization() {
  const t = useSay();
  return (
    <Doc id="organization-switch">
      <div className="flex flex-wrap items-start gap-6">
        {(["expanded", "collapsed"] as const).map((state) => (
          <Sample key={state} name={t(state === "expanded" ? "open" : "folded")}>
            <div data-sidebar-sample={state}>
              {" "}
              <div className="flex w-54 flex-col gap-4 sidebar-folded:w-10">
                <SidebarScopeProvider scope={state}>
                  <ShellPlacement value="sidebar">
                    <Organizations />
                    <DemoOrganization copy={false} />
                  </ShellPlacement>
                </SidebarScopeProvider>
              </div>
            </div>{" "}
          </Sample>
        ))}
      </div>
    </Doc>
  );
}
