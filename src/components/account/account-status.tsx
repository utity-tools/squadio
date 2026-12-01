"use client";

import { LogInIcon, LogOutIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { menuItemClass, sidebarAlertClass, useShellPlacement } from "@/components/shell/placement";
import { SidebarTip } from "@/components/shell/sidebar-tip";
import {
  isThemePreference,
  themePreferences,
  writeThemePreference,
} from "@/components/theme/theme";
import { SidebarTheme, themeIcons, useThemePreference } from "@/components/theme/theme-switch";
import { Button } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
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
import { pathInLocale } from "@/i18n/locale-path";
import { Link, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { initials } from "@/lib/format/initials";
import { cn } from "@/lib/utils";

import { useSignOut } from "./use-sign-out";

type Account = { name: string; email: string };

type AccountStatusViewProps = {
  account: Account | null;
  /** The sign-up switch: off, nothing invites signing in (ADR 0012). */
  signUp: boolean;
};

/**
 * The account at the sidebar's foot (design system, N-01 and N-03): the avatar and the name open
 * its name and email, the theme, the language and «Cerrar sesión». Without an account, the theme
 * switch is in its place, with an outline «Entrar» while accounts are open. In the ☰ menu it is a
 * 44 px «Cerrar sesión» or «Entrar» row.
 */
export function AccountStatusView({ account, signUp }: AccountStatusViewProps) {
  const t = useTranslations("Account");
  const placement = useShellPlacement();

  if (account) {
    return placement === "menu" ? (
      <MenuAccount account={account} />
    ) : (
      <AccountMenu account={account} />
    );
  }
  if (placement === "menu") {
    return (
      signUp && (
        <Link href="/sign-in" className={menuItemClass}>
          <LogInIcon aria-hidden />
          {t("signIn")}
        </Link>
      )
    );
  }
  return (
    <>
      <SidebarTheme />
      {signUp && (
        <SidebarTip label={t("signIn")}>
          <Button
            asChild
            variant="outline"
            className="w-full justify-start gap-2 overflow-hidden has-[>svg]:px-3 pointer-coarse:min-h-11"
          >
            <Link href="/sign-in">
              <LogInIcon aria-hidden />
              <span className="sidebar-folded:sr-only">{t("signIn")}</span>
            </Link>
          </Button>
        </SidebarTip>
      )}
    </>
  );
}

/** Two initials on the brand's tint: the account has no picture in Squadio yet. */
function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full tint-brand font-semibold text-brand-text",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

type Locale = (typeof routing.locales)[number];
const isLocale = (value: string): value is Locale =>
  routing.locales.some((known) => known === value);

/** The page in another language, with its query. */
function useChangeLanguage() {
  const locale = useLocale();
  const router = useRouter();
  return {
    locale,
    // The URL is read when the person chooses, never while rendering (Cache Components).
    changeLanguage(next: string) {
      if (next === locale || !isLocale(next)) return;
      const { pathname, search, hash } = window.location;
      router.replace(pathInLocale(pathname, search + hash), {
        locale: next,
      });
    },
  };
}

function AccountMenu({ account }: { account: Account }) {
  return <AccountMenuView account={account} {...useSignOut()} />;
}

type AccountMenuViewProps = { account: Account } & Pick<
  ReturnType<typeof useSignOut>,
  "pending" | "failed"
> & { signOut: () => void };

function MenuAccount({ account }: { account: Account }) {
  return <MenuAccountView account={account} {...useSignOut()} />;
}

/** The sidebar's account and its menu; what signing out does is its owner's. */
export function AccountMenuView({ account, signOut, pending, failed }: AccountMenuViewProps) {
  const t = useTranslations("Account");
  const { locale, changeLanguage } = useChangeLanguage();
  const identity = useId();
  const themeLabel = useId();
  const languageLabel = useId();
  const theme = useTranslations("Theme");
  const preference = useThemePreference();

  return (
    <div className="w-full">
      <DropdownMenu>
        <SidebarTip label={t("accountOf", { name: account.name })}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              aria-busy={pending}
              className="w-full justify-start gap-2 overflow-hidden border-0 px-2 pointer-coarse:min-h-11"
            >
              {/* Named by its text, not aria-label: an aria-label must include the visible text,
                  and the initials are not words. */}
              <span className="sr-only">{t("accountOf", { name: account.name })}</span>
              <Avatar name={account.name} className="size-6 text-caption" />
              <span aria-hidden className="truncate sidebar-folded:hidden">
                {account.name}
              </span>
            </Button>
          </DropdownMenuTrigger>
        </SidebarTip>
        <DropdownMenuContent
          side="top"
          align="start"
          aria-describedby={identity}
          className="w-72 max-w-[calc(100vw-2rem)]"
        >
          <div id={identity} className="flex items-center gap-3 px-2 py-2">
            <Avatar name={account.name} className="size-9 text-small" />
            <div className="min-w-0">
              <p className="truncate text-body font-semibold">{account.name}</p>
              <p className="truncate text-small text-muted-foreground">{account.email}</p>
            </div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuLabel id={themeLabel}>{theme("label")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            aria-labelledby={themeLabel}
            value={preference}
            onValueChange={(value) => {
              if (isThemePreference(value)) writeThemePreference(value);
            }}
          >
            {themePreferences.map((option) => {
              const Icon = themeIcons[option];
              return (
                <DropdownMenuRadioItem
                  key={option}
                  value={option}
                  // The menu stays open, to see the theme and choose another.
                  onSelect={(event) => event.preventDefault()}
                >
                  <Icon aria-hidden className="text-muted-foreground" />
                  {theme(option)}
                </DropdownMenuRadioItem>
              );
            })}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuLabel id={languageLabel}>{t("language")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            aria-labelledby={languageLabel}
            value={locale}
            onValueChange={changeLanguage}
          >
            {routing.locales.map((option) => (
              <DropdownMenuRadioItem key={option} value={option} lang={option}>
                {t(`languages.${option}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => signOut()}>
            <LogOutIcon aria-hidden />
            {t("signOut")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {failed && (
        <p role="alert" className={sidebarAlertClass}>
          {t("signOutFailed")}
        </p>
      )}
    </div>
  );
}

/**
 * The account in the ☰ menu: who is signed in, the language and «Cerrar sesión», marked unavailable
 * rather than disabled while it signs out. What signing out does is its owner's.
 */
export function MenuAccountView({ account, signOut, pending, failed }: AccountMenuViewProps) {
  const t = useTranslations("Account");
  const { locale, changeLanguage } = useChangeLanguage();

  return (
    <>
      <div className="flex min-h-11 min-w-0 items-center gap-3 px-3 py-1">
        <Avatar name={account.name} className="size-8 text-caption" />
        <div className="min-w-0">
          <p className="truncate text-body font-medium">
            <span className="sr-only">{t("signedInAs")}</span> {account.name}
          </p>
          <p className="truncate text-small text-muted-foreground">{account.email}</p>
        </div>
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3 px-3 [&_[role=radio]]:h-11">
        <span aria-hidden className="text-body text-muted-foreground">
          {t("language")}
        </span>
        <Segmented aria-label={t("language")} value={locale} onValueChange={changeLanguage}>
          {routing.locales.map((option) => (
            <SegmentedItem key={option} value={option} lang={option}>
              {t(`languages.${option}`)}
            </SegmentedItem>
          ))}
        </Segmented>
      </div>
      <button
        type="button"
        aria-disabled={pending}
        aria-busy={pending}
        className={cn(menuItemClass, "aria-disabled:opacity-50")}
        onClick={() => signOut()}
      >
        <LogOutIcon aria-hidden />
        {t("signOut")}
      </button>
      {failed && (
        <p role="alert" className="px-3 text-body text-status-bad-text">
          {t("signOutFailed")}
        </p>
      )}
    </>
  );
}
