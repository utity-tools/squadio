"use client";

import { ArrowRightIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { ThemeSwitch } from "@/components/theme/theme-switch";
import { Button } from "@/components/ui/button";
import { controlClassName } from "@/components/ui/field";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { SITE_PAGES, SITE_ROOT, matches, pagePath } from "@/lib/design-system/site-index";
import { cn } from "@/lib/utils";

const ITEM =
  "flex items-center rounded-md px-2 py-1 hover:bg-muted hover:text-foreground pointer-coarse:min-h-11";
const here = (current: boolean) => (current ? "bg-muted font-semibold" : "text-muted-foreground");

/** The index: the pages by group, the open one with its sections; a search shows every match. */
function Index({ onGo }: { onGo?: () => void }) {
  const t = useTranslations("DesignSystem");
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const pages = SITE_PAGES.map(({ slug, group, sections }) => {
    const title = t(`pages.${slug}.title`);
    const found = sections
      .map(({ id, code }) => ({ id, code, name: t(`sections.${id}.name`) }))
      .filter(({ id, code, name }) =>
        matches(query, [code, name, ...(t.raw(`sections.${id}.rules`) as string[])]),
      );
    return { slug, group, title, found };
  }).filter(({ title, found }) => found.length > 0 || matches(query, [title]));

  return (
    <div className="flex flex-col gap-6">
      <div role="search" aria-label={t("shell.search")} className="flex flex-col gap-2">
        <span className="relative">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            aria-label={t("shell.search")}
            placeholder={t("shell.placeholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={cn(controlClassName(), "ps-9")}
          />
        </span>
        <p role="status" className="px-2 text-small text-muted-foreground empty:hidden">
          {searching && pages.length === 0 && t("shell.none", { query: query.trim() })}
        </p>
      </div>
      <nav aria-label={t("shell.nav")} className="flex flex-col gap-6">
        {!searching && (
          <Link
            href={SITE_ROOT}
            onClick={onGo}
            aria-current={pathname === SITE_ROOT ? "page" : undefined}
            className={cn(ITEM, "text-body", here(pathname === SITE_ROOT))}
          >
            {t("shell.intro")}
          </Link>
        )}
        {(["base", "product"] as const).map((group) => {
          const own = pages.filter((page) => page.group === group);
          if (own.length === 0) return null;
          return (
            <div key={group} className="flex flex-col gap-1">
              <p className="px-2 pb-1 text-caption font-semibold text-muted-foreground">
                {t(`groups.${group}`)}
              </p>
              {own.map(({ slug, title, found }) => {
                const open = pathname === pagePath(slug);
                return (
                  <div key={slug} className="flex flex-col gap-0.5">
                    <Link
                      href={pagePath(slug)}
                      onClick={onGo}
                      aria-current={open ? "page" : undefined}
                      className={cn(ITEM, "justify-between text-body", here(open))}
                    >
                      {title}
                      <ChevronRightIcon
                        aria-hidden
                        className={cn(
                          "size-4 transition-transform",
                          (open || searching) && "rotate-90",
                        )}
                      />
                    </Link>
                    {(open || searching) && found.length > 0 && (
                      <div className="ms-3 flex flex-col border-s ps-1">
                        {found.map(({ id, name }) => (
                          <Link
                            key={id}
                            href={`${pagePath(slug)}#${id}`}
                            onClick={onGo}
                            className={cn(ITEM, "text-small text-muted-foreground")}
                          >
                            {name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </nav>
    </div>
  );
}

function Language() {
  const t = useTranslations("DesignSystem.shell");
  const names = useTranslations("Landing.footer.languages");
  const locale = useLocale();
  const pathname = usePathname();
  return (
    <nav aria-label={t("language")} className="flex gap-1">
      {routing.locales.map((option) => (
        <Link
          key={option}
          href={pathname}
          locale={option}
          lang={option}
          hrefLang={option}
          aria-current={option === locale ? "true" : undefined}
          className={cn(
            "inline-flex h-7.5 min-w-8 items-center justify-center rounded-md px-2 text-small uppercase pointer-coarse:size-11",
            option === locale
              ? "bg-muted font-semibold"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option}
          <span className="sr-only normal-case"> · {names(option)}</span>
        </Link>
      ))}
    </nav>
  );
}

/** The frame of /design-system: the bar, the index and the page. Nothing in it asks for data. */
export function SiteShell({ children }: { children: ReactNode }) {
  const t = useTranslations("DesignSystem");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-overlay focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-body"
      >
        {t("shell.skip")}
      </a>
      <header className="sticky top-0 z-raised flex h-14 items-center justify-between gap-2 border-b bg-background px-8 max-sm:px-4">
        <Link
          href={SITE_ROOT}
          className="flex items-center gap-3 rounded-md pointer-coarse:min-h-11"
        >
          <Logo wordmark="from-sm" />
          <span className="border-s ps-3 text-body text-muted-foreground max-md:sr-only">
            {t("name")}
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="max-sm:hidden">
            <Link href="/">
              {t("shell.toApp")}
              <ArrowRightIcon aria-hidden />
            </Link>
          </Button>
          <Language />
          <ThemeSwitch />
        </div>
      </header>
      <details
        open={open}
        onToggle={(event) => setOpen(event.currentTarget.open)}
        className="border-b px-4 py-1 lg:hidden"
      >
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 rounded-sm text-body font-semibold">
          <ChevronRightIcon
            aria-hidden
            className={cn("size-4 transition-transform", open && "rotate-90")}
          />
          {t("shell.index")}
        </summary>
        <div className="py-4">
          <Index onGo={() => setOpen(false)} />
        </div>
      </details>
      <div className="mx-auto flex w-full max-w-[85rem] flex-1">
        <aside
          aria-label={t("shell.index")}
          className="sticky top-14 h-[calc(100dvh-3.5rem)] w-72 shrink-0 overflow-y-auto border-e px-6 py-8 max-lg:hidden"
        >
          <Index />
        </aside>
        <main
          id="content"
          tabIndex={-1}
          className="flex min-w-0 flex-1 scroll-mt-14 flex-col gap-12 px-12 py-12 outline-none max-md:px-4 max-md:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
