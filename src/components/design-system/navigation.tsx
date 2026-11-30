"use client";

import { cn } from "@/lib/utils";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FolderIcon,
  HouseIcon,
  LogOutIcon,
  MenuIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  UsersIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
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

function Side({ open, at }: { open: boolean; at: string }) {
  const t = useSay();
  return (
    <div
      className={cn(
        "flex h-112 flex-col gap-4 rounded-lg border bg-background p-2",
        open ? "w-56" : "w-14",
      )}
    >
      <span className="flex h-9 items-center px-1.5">
        <Logo className={open ? undefined : "[&>span]:hidden"} />
      </span>
      <div className="flex flex-col gap-1">
        {sectionsOf(t).map(([Icon, name]) => (
          <a
            key={name}
            href="#sidebar"
            aria-label={name}
            aria-current={name === at ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-3 rounded-md px-3 text-body text-muted-foreground hover:bg-muted hover:text-foreground",
              name === at && "bg-selected font-semibold text-selected-foreground",
            )}
          >
            <Icon aria-hidden className="size-4 shrink-0" />
            {open && name}
          </a>
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-2">
        <Button
          variant="outline"
          size={open ? "sm" : "icon"}
          className={open ? "justify-start" : undefined}
          aria-label={open ? undefined : t("cnOrganizationNorthConsulting")}
        >
          {open ? t("northConsulting") : "CN"}
        </Button>
        <Button
          variant="ghost"
          size={open ? "sm" : "icon"}
          className={open ? "justify-start" : undefined}
          aria-label={open ? undefined : t("lfAccountOfLucia")}
        >
          <span
            aria-hidden
            className="grid size-6 place-items-center rounded-full tint-brand text-caption font-semibold text-brand-text"
          >
            LF
          </span>
          {open && "Lucía Ferrer"}
        </Button>
        <Button
          variant="ghost"
          size={open ? "sm" : "icon"}
          className={cn("border-t", open && "justify-start")}
          aria-label={open ? undefined : t("unfoldTheSidebar")}
        >
          {open ? <PanelLeftCloseIcon aria-hidden /> : <PanelLeftOpenIcon aria-hidden />}
          {open && t("fold")}
        </Button>
      </div>
    </div>
  );
}

export function Sidebar() {
  const t = useSay();
  return (
    <Doc id="sidebar">
      <div className="flex flex-wrap gap-6">
        <Sample name={t("open")}>
          <Side open at={t("home")} />
        </Sample>
        <Sample name={t("folded")}>
          <Side open={false} at={t("home")} />
        </Sample>
        <Sample name={t("insideASection")}>
          <Side open at={t("projects")} />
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
      <div className="flex flex-wrap items-center gap-2">
        {[t("northConsulting"), "CN"].map((name) => (
          <DropdownMenu key={name}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size={name === "CN" ? "icon" : "sm"}
                aria-label={name === "CN" ? t("cnOrganizationNorthConsulting") : undefined}
              >
                {name}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>{t("yourOrganizations")}</DropdownMenuLabel>
              <DropdownMenuItem>
                <span className="flex-1">{t("northConsulting")}</span>
                <CheckIcon aria-label={t("current")} />
              </DropdownMenuItem>
              <DropdownMenuItem>{t("southStudio")}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>{t("organizationSettings")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ))}
      </div>
    </Doc>
  );
}
