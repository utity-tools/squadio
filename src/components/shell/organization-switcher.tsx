"use client";

import { BuildingIcon, ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, useRouter } from "@/i18n/navigation";
import { answered } from "@/lib/actions/answered";
import { initials } from "@/lib/format/initials";
import { cn } from "@/lib/utils";

import { sidebarAlertClass, useCloseMenu, useShellPlacement } from "./placement";
import { SidebarTip } from "./sidebar-tip";

type Organization = { id: string; name: string; example: boolean };

type OrganizationSwitcherProps = {
  /** The account's organizations, in the order it joined them. */
  organizations: Organization[];
  /** The one the session works in. */
  activeId: string;
  /** Makes another of them the active one; the server checks the membership. */
  switchTo: (organizationId: string) => Promise<{ ok: boolean }>;
};

/** The active organization, which opens the account's: the request's answer moves the page on. */
export function OrganizationSwitcher({
  organizations,
  activeId,
  switchTo,
}: OrganizationSwitcherProps) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  const closeMenu = useCloseMenu();

  function choose(id: string) {
    if (id === activeId || pending) return;
    setFailed(false);
    startTransition(async () => {
      const result = await answered(switchTo, () => ({ ok: false }))(id);
      // The page the person was on may belong to the other organization: its own page does not.
      // Already there, that page stays, and the ☰ menu would stay over it.
      if (result.ok) {
        closeMenu();
        router.push("/organization");
      } else setFailed(true);
    });
  }

  return (
    <OrganizationMenu
      organizations={organizations}
      activeId={activeId}
      settingsHref="/organization"
      pending={pending}
      failed={failed}
      onChoose={choose}
    />
  );
}

type OrganizationMenuProps = Pick<OrganizationSwitcherProps, "organizations" | "activeId"> & {
  settingsHref: string;
  pending?: boolean;
  failed?: boolean;
  onChoose: (organizationId: string) => void;
};

/**
 * The active organization (design board 14): it opens «Tus organizaciones», the active one
 * checked, and «Ajustes de la organización». With one organization the menu offers only the
 * settings. An example organization (adopted from a visitor's copy) carries the «Demo» chip. The
 * folded sidebar shows its initials, with the same menu (design system, N-04).
 */
export function OrganizationMenu({
  organizations,
  activeId,
  settingsHref,
  pending = false,
  failed = false,
  onChoose,
}: OrganizationMenuProps) {
  const t = useTranslations("Shell");
  const placement = useShellPlacement();
  const groupLabel = useId();
  const active = organizations.find((organization) => organization.id === activeId);
  if (!active) return null;

  const sidebar = placement === "sidebar";
  const trigger = (
    <DropdownMenuTrigger asChild>
      <Button
        variant="outline"
        size="sm"
        aria-busy={pending}
        className={cn(
          "min-w-0 justify-start gap-2 max-lg:h-11",
          placement === "menu" && "min-h-11 w-full",
          sidebar &&
            "h-9 w-full overflow-hidden pointer-coarse:min-h-11 sidebar-folded:justify-center",
          sidebar && "sidebar-folded:has-[>svg]:px-0",
        )}
      >
        {/* Its name is what it shows, after a hidden prefix (WCAG 2.5.3, label in name). */}
        <span className="sr-only">{t("organizationPrefix")}</span>{" "}
        {sidebar && (
          <span aria-hidden className="hidden sidebar-folded:block">
            {initials(active.name)}
          </span>
        )}
        <span className={cn("truncate", sidebar && "sidebar-folded:sr-only")}>{active.name}</span>
        {active.example && (
          <>
            {" "}
            <Chip tone="demo" className={cn(sidebar && "sidebar-folded:sr-only")}>
              {t("demo")}
            </Chip>
          </>
        )}
        <ChevronDownIcon
          aria-hidden
          className={cn("ms-auto size-4 text-muted-foreground", sidebar && "sidebar-folded:hidden")}
        />
      </Button>
    </DropdownMenuTrigger>
  );

  return (
    <div
      className={cn("flex min-w-0 flex-col gap-1", (sidebar || placement === "menu") && "w-full")}
    >
      <DropdownMenu>
        {sidebar ? <SidebarTip label={active.name}>{trigger}</SidebarTip> : trigger}
        <DropdownMenuContent
          side={sidebar ? "top" : "bottom"}
          align="start"
          className="w-72 max-w-[calc(100vw-2rem)]"
        >
          {organizations.length > 1 && (
            <>
              <DropdownMenuLabel id={groupLabel}>{t("yourOrganizations")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                aria-labelledby={groupLabel}
                value={activeId}
                onValueChange={onChoose}
              >
                {organizations.map((organization) => (
                  <DropdownMenuRadioItem
                    key={organization.id}
                    value={organization.id}
                    className="min-h-9 gap-2 pl-2 max-lg:min-h-11 [&>span:first-child]:start-auto [&>span:first-child]:end-2"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-caption font-semibold",
                        organization.id === activeId
                          ? "tint-brand text-brand-text"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {initials(organization.name)}
                    </span>
                    <span className="truncate pe-6">{organization.name}</span>
                    {organization.example && <Chip tone="demo">{t("demo")}</Chip>}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem asChild className="max-lg:min-h-11">
            <Link href={settingsHref}>
              <BuildingIcon aria-hidden />
              {t("organizationSettings")}
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {failed && (
        <p
          role="alert"
          className={
            sidebar ? cn(sidebarAlertClass, "bottom-24") : "text-body text-status-bad-text"
          }
        >
          {t("switchFailed")}
        </p>
      )}
    </div>
  );
}

/**
 * The demo a visitor works in (design board "Inicio"): named, with its «Demo» chip, and a note
 * that its names and figures are fictitious. There is nothing to switch to.
 */
export function DemoOrganization({ copy }: { copy: boolean }) {
  const t = useTranslations("Shell");
  const placement = useShellPlacement();

  const sidebar = placement === "sidebar";
  const note = copy ? t("fictitiousCopy") : t("fictitious");

  const named = (
    <div
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-body",
        placement === "menu" && "min-h-11 px-3",
        sidebar && "px-3 sidebar-folded:hidden",
      )}
    >
      <span className="truncate font-medium">{t("demoOrganization")}</span>
      {/* «Consultora Demo» already says it: the chip is for the eye. */}
      <Chip tone="demo" aria-hidden>
        {t("demo")}
      </Chip>
      <span className="text-small text-muted-foreground">{note}</span>
    </div>
  );
  if (!sidebar) return named;
  return (
    <>
      {named}
      {/* A button, so the keyboard reaches what the initials stand for. It opens nothing. */}
      <SidebarTip label={`${t("demoOrganization")} · ${note}`}>
        <button
          type="button"
          className="hidden h-9 w-full cursor-help items-center justify-center rounded-md border border-input text-small font-medium pointer-coarse:min-h-11 sidebar-folded:flex"
        >
          <span aria-hidden>{initials(t("demoOrganization"))}</span>
          <span className="sr-only">{t("demoOrganization")}</span>
        </button>
      </SidebarTip>
    </>
  );
}
