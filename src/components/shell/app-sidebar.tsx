"use client";

import {
  BuildingIcon,
  FolderIcon,
  HouseIcon,
  type LucideIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  TagsIcon,
  UsersIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { ShellPlacement, menuItemClass, useShellPlacement } from "./placement";

import {
  type SidebarScope,
  bootstrapSidebar,
  sidebarCookieName,
  writeSidebarState,
} from "./sidebar-state";
import { SidebarScopeProvider, SidebarTip, useFolded } from "./sidebar-tip";

// The icons of the design system's map ("De la maqueta al repo"), by section. A section shows up
// only once its page exists: never disabled, never "coming soon".
const icons = {
  home: HouseIcon,
  projects: FolderIcon,
  people: UsersIcon,
  categories: TagsIcon,
  organization: BuildingIcon,
} satisfies Record<string, LucideIcon>;

export type SidebarIcon = keyof typeof icons;

type AppSidebarProps = {
  scope: SidebarScope;
  /** The sections, as `SidebarLink`s. */
  children: ReactNode;
  /** Above the sections: the logo. */
  top?: ReactNode;
  /** Below the sections, above the fold button: the organization, the theme and the account. */
  bottom?: ReactNode;
};

/**
 * The app's side navigation: open, 232 px with icon and label; folded, a 56 px rail. Folding moves
 * no icon: rows keep their height and their icons their column (design system, N-01). The look
 * follows the attribute the inline script put on <html> (the `sidebar-folded` variant in
 * globals.css), so it is right from the first paint; React state only drives the button and the
 * tooltips. Below lg there is none: the ☰ menu holds the sections (`AppMenu`). From lg there is no
 * top bar (ADR 0017), so the sidebar is the page's banner: it holds the logo on top and the shell's
 * corner at its foot, and stays in view at the window's height.
 */
export function AppSidebar({ scope, children, top, bottom }: AppSidebarProps) {
  const t = useTranslations("Shell");
  // Next.js renders a 404 on the client, where the inline script never runs: start it here then.
  useEffect(() => {
    if (!document.documentElement.dataset.sidebarApp) {
      bootstrapSidebar(sidebarCookieName("app"), sidebarCookieName("editor"));
    }
  }, []);

  return (
    <SidebarScopeProvider scope={scope}>
      <ShellPlacement value="sidebar">
        {/* A piece's alert floats beside it: above the page then. */}
        <header className="flex w-58 shrink-0 flex-col gap-2 overflow-x-hidden overflow-y-auto border-e bg-background px-2 py-3 transition-[width] duration-(--duration-layout) ease-snappy has-[[role=alert]]:z-popover motion-reduce:transition-none max-lg:hidden lg:sticky lg:top-0 lg:h-dvh lg:self-start sidebar-folded:w-14">
          <SidebarRows
            label={t("sections")}
            top={top}
            bottom={bottom}
            onFold={(folded) => writeSidebarState(scope, folded ? "collapsed" : "expanded")}
          >
            {children}
          </SidebarRows>
        </header>
      </ShellPlacement>
    </SidebarScopeProvider>
  );
}

/** What a sidebar holds, from the logo to the fold button, whose press `onFold` answers. */
export function SidebarRows({
  label,
  top,
  bottom,
  onFold,
  children,
}: Pick<AppSidebarProps, "top" | "bottom" | "children"> & {
  /** The sections' landmark. */
  label: string;
  onFold: (folded: boolean) => void;
}) {
  // Not a fixed id: Next.js keeps the previous page, hidden, in the document.
  const navId = useId();
  return (
    <>
      {top && <div className="mb-3 flex w-full">{top}</div>}
      <nav id={navId} aria-label={label} className="w-full">
        <ul className="flex flex-col gap-0.5">{children}</ul>
      </nav>
      {bottom && <div className="mt-auto flex w-full flex-col items-start gap-2">{bottom}</div>}
      <div className={cn("w-full", bottom ? "border-t pt-2" : "mt-auto")}>
        <FoldButton controls={navId} onFold={onFold} />
      </div>
    </>
  );
}

function FoldButton({ controls, onFold }: { controls: string; onFold: (folded: boolean) => void }) {
  const t = useTranslations("Shell");
  const folded = useFolded();
  return (
    <SidebarTip label={t("unfold")}>
      <Button
        variant="ghost"
        aria-expanded={!folded}
        aria-controls={controls}
        aria-label={folded ? t("unfold") : t("fold")}
        className="w-full justify-start gap-2 overflow-hidden border-0 text-muted-foreground has-[>svg]:px-3 pointer-coarse:min-h-11"
        onClick={() => onFold(!folded)}
      >
        {folded ? (
          <PanelLeftOpenIcon aria-hidden className="size-4" />
        ) : (
          <PanelLeftCloseIcon aria-hidden className="size-4" />
        )}
        {/* The button's name starts with it (WCAG 2.5.3). */}
        <span aria-hidden className="sidebar-folded:hidden">
          {t("foldShort")}
        </span>
      </Button>
    </SidebarTip>
  );
}

type SidebarLinkProps = {
  href: string;
  icon: SidebarIcon;
  label: string;
  /**
   * The page is this section (`true`, `aria-current="page"`), or a page inside it (`"section"`,
   * `aria-current="true"`): a project, or the editor, in Proyectos. The page says so rather than the
   * URL: reading the URL in a client component would keep every page from prerendering.
   */
  current?: boolean | "section";
};

/**
 * A section: the current one sits on --selected at weight 600 (ADR 0014). In the ☰ menu, a 44 px
 * row with its label, and no tooltip.
 */
export function SidebarLink({ href, icon, label, current = false }: SidebarLinkProps) {
  const placement = useShellPlacement();
  const Icon = icons[icon];
  const ariaCurrent = current === true ? "page" : current === "section" ? "true" : undefined;

  if (placement === "menu") {
    return (
      <li>
        <Link href={href} aria-current={ariaCurrent} className={menuItemClass}>
          <Icon aria-hidden />
          <span className="truncate">{label}</span>
        </Link>
      </li>
    );
  }

  const link = (
    <Link
      href={href}
      aria-current={ariaCurrent}
      className="flex h-9 items-center gap-2 rounded-lg px-3 text-body text-muted-foreground transition-colors duration-(--duration-fast) hover:bg-accent hover:text-foreground motion-reduce:transition-none pointer-coarse:min-h-11 [&[aria-current]]:bg-selected [&[aria-current]]:font-semibold [&[aria-current]]:text-selected-foreground"
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="truncate sidebar-folded:sr-only">{label}</span>
    </Link>
  );

  return (
    <li>
      <SidebarTip label={label}>{link}</SidebarTip>
    </li>
  );
}
