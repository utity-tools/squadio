"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { AccountMenuView, MenuAccountView } from "@/components/account/account-status";
import { Logo } from "@/components/brand/logo";
import { MenuPanel, MenuRows } from "@/components/shell/app-menu";
import { SidebarLink, SidebarRows } from "@/components/shell/app-sidebar";
import { Breadcrumbs } from "@/components/shell/breadcrumbs";
import { DemoOrganization, OrganizationMenu } from "@/components/shell/organization-switcher";
import { ShellPlacement } from "@/components/shell/placement";
import { SidebarScopeProvider } from "@/components/shell/sidebar-tip";
import { TopBarRow } from "@/components/shell/top-bar";
import { pagePath } from "@/lib/design-system/site-index";

import { Doc, Sample } from "./doc";

const useSay = () => useTranslations("DesignSystem.samples.navigation");

// ---------------------------------------------------------------- navigation

const SECTIONS = ["home", "projects", "people"] as const;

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
              {SECTIONS.map((section) => (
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
  const shell = useTranslations("Shell");
  const href = pagePath("navigation");
  const projects = { label: t("projects"), href };
  const portal = { label: t("customerPortal"), href };
  // Each trail its own landmark.
  const label = (sample: string) => `${shell("breadcrumb")} · ${sample}`;
  return (
    <Doc id="breadcrumbs">
      <div className="flex flex-wrap gap-12">
        <Sample name={t("desktop")}>
          <Breadcrumbs
            label={label(t("desktop"))}
            items={[projects, portal, { label: "Plan A" }]}
          />
        </Sample>
        <Sample name={t("phone")}>
          <ShellPlacement value="bar">
            <Breadcrumbs
              label={label(t("phone"))}
              items={[projects, portal, { label: "Plan A" }]}
            />
          </ShellPlacement>
        </Sample>
        <Sample name={t("longName")}>
          <div className="w-72 max-w-full">
            <Breadcrumbs
              label={label(t("longName"))}
              items={[projects, { label: t("migrationOfThe2027Booking") }]}
            />
          </div>
        </Sample>
      </div>
    </Doc>
  );
}

export function Mobile() {
  const t = useSay();
  const shell = useTranslations("Shell");
  const [open, setOpen] = useState(false);
  const account = { account: LUCIA, signOut: nothing, pending: false, failed: false };
  const rows = (sample: string) => (
    <MenuRows
      label={`${shell("sections")} · ${sample}`}
      organization={<Organizations />}
      account={<MenuAccountView {...account} />}
    >
      {SECTIONS.map((section) => (
        <SidebarLink
          key={section}
          href={pagePath("navigation")}
          icon={section}
          label={t(section)}
          current={section === "projects"}
        />
      ))}
    </MenuRows>
  );
  return (
    <Doc id="phone-menu">
      <div className="flex flex-wrap items-start gap-8">
        <Sample name={t("barAndMenuOnA")}>
          <div className="w-80 max-w-full overflow-hidden rounded-lg border">
            <TopBarRow
              className="border-b"
              logo={<Logo wordmark="from-sm" />}
              trail={
                <Breadcrumbs
                  label={`${shell("breadcrumb")} · ${t("barAndMenuOnA")}`}
                  items={[{ label: t("projects") }]}
                />
              }
              menu={
                <MenuPanel open={open} onOpenChange={setOpen}>
                  {rows(shell("menu"))}
                </MenuPanel>
              }
            />
            <div className="flex min-h-128 flex-col gap-4 bg-popover p-4">
              {rows(t("barAndMenuOnA"))}
            </div>
          </div>
        </Sample>
        <Sample name={t("accountMenu")}>
          <div className="w-54">
            <SidebarScopeProvider scope="expanded">
              <ShellPlacement value="sidebar">
                <AccountMenuView {...account} />
              </ShellPlacement>
            </SidebarScopeProvider>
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
