import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { SidebarTheme } from "@/components/theme/theme-switch";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { AppMenu } from "./app-menu";
import { AppSidebar, SidebarLink } from "./app-sidebar";
import { Breadcrumbs } from "./breadcrumbs";
import { ConnectionBanner } from "./connection-banner";
import { ShellPlacement } from "./placement";
import type { SidebarScope } from "./sidebar-state";

type AppShellProps = {
  /** The app's pages, where the sidebar starts open, or the scenario editor, where it is folded. */
  scope: SidebarScope;
  /**
   * The organization, at the sidebar's foot and the ☰ menu's, which reads the request: render it
   * inside Suspense.
   */
  organization?: ReactNode;
  /**
   * The trail, as `Breadcrumbs`. A section's own page may leave it out: the bar below lg is then
   * titled with the section.
   */
  crumbs?: ReactNode;
  /**
   * The account corner, which reads the request: render it inside Suspense. `null` while the page
   * loads, to keep its place empty; without one, the sidebar's foot offers the theme.
   */
  account?: ReactNode;
  /**
   * The section the page belongs to: Inicio, Proyectos, Personas, or a page inside Proyectos (a
   * project, the editor), whose section is marked without being the current page.
   */
  current?: "home" | "projects" | "inside-projects" | "people";
  /** Sections after Inicio, Proyectos and Personas, as `SidebarLink`s: only those whose page exists. */
  sections?: ReactNode;
  /**
   * The page names its organization and its place in a card of its own from lg, as the scenario
   * editor does (ADR 0017): the sidebar and the trail above the page leave them out there.
   */
  card?: boolean;
  children: ReactNode;
};

/**
 * The app's frame, one for every page (ADR 0017). From lg there is no top bar: the sidebar is the
 * banner, with the logo on top and the organization and the account, which holds the theme, at its
 * foot, and the trail sits above the page when it has two crumbs or more (one would repeat the heading).
 * Below lg (boards 28–30) a 56 px top bar holds the logo and the way back, or the page's title, and
 * its ☰ menu the sections, the organization, the theme and the account. In the editor, from `md`, the frame holds to the
 * window's height, so the canvas fits it. There a band atop the page says when the connection is
 * down (Errors board, section 5): the editor is the only page that saves.
 */
export function AppShell({
  scope,
  organization,
  crumbs,
  account,
  current,
  sections,
  card = false,
  children,
}: AppShellProps) {
  const t = useTranslations("Shell");
  const nav = (
    <>
      <SidebarLink href="/home" icon="home" label={t("home")} current={current === "home"} />
      <SidebarLink
        href="/projects"
        icon="projects"
        label={t("projects")}
        current={current === "projects" || (current === "inside-projects" && "section")}
      />
      <SidebarLink
        href="/people"
        icon="people"
        label={t("people")}
        current={current === "people"}
      />
      {sections}
    </>
  );

  return (
    <div
      data-sidebar-scope={scope}
      className={cn("flex min-h-dvh flex-1 flex-col", scope === "editor" && "md:max-h-dvh")}
    >
      <header className="flex min-h-14 items-center gap-3 border-b bg-background py-1 ps-4 pe-2 lg:hidden">
        <Link
          href="/home"
          aria-label={t("homeLink")}
          className="-mx-2 flex min-h-11 items-center rounded-md px-2"
        >
          <Logo wordmark="from-sm" />
        </Link>
        <span aria-hidden className="h-6 w-px bg-border max-sm:hidden" />
        <div className="min-w-0 flex-1">
          <ShellPlacement value="bar">
            {crumbs ??
              (current && current !== "inside-projects" && (
                <Breadcrumbs items={[{ label: t(current) }]} />
              ))}
          </ShellPlacement>
        </div>
        <AppMenu organization={organization} sections={nav} account={account} />
      </header>
      <div className="flex min-h-0 flex-1">
        <AppSidebar
          scope={scope}
          top={
            <Link href="/home" aria-label={t("homeLink")} className="rounded-md p-2">
              {/* The wordmark goes when the sidebar folds to its icons. */}
              <Logo className="sidebar-folded:[&>span]:hidden" />
            </Link>
          }
          bottom={
            <>
              {!card && organization}
              {/* Its row is kept while the account streams in, so the foot does not jump. */}
              <div className="flex min-h-9 w-full flex-col items-start gap-2 pointer-coarse:min-h-11">
                {account === undefined ? <SidebarTheme /> : account}
              </div>
            </>
          }
        >
          {nav}
        </AppSidebar>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* In the page's column, so the sidebar keeps the window's height whatever it takes. */}
          {scope === "editor" && <ConnectionBanner />}
          {crumbs && !card && (
            <div
              className={cn(
                "max-lg:hidden [&:not(:has(li+li))]:hidden",
                scope === "editor" ? "border-b px-4 py-2" : "px-8 pt-6",
              )}
            >
              {crumbs}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
