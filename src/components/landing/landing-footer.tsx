import { useLocale, useTranslations } from "next-intl";

import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

import { DEMO, REPOSITORY, SECTIONS, WRAP } from "./landing-links";

const LINK = "text-small text-stage-muted hover:text-stage-ink";

/**
 * The footer (ADR 0018): the mark, then five columns of links, and the language. The landing is
 * always dark, so it has no theme switch.
 */
export function LandingFooter() {
  const t = useTranslations("Landing");
  const locale = useLocale();
  const external = (path: string) => `${REPOSITORY}/${path}`;
  const columns: { title: string; links: { label: string; href: string; app?: boolean }[] }[] = [
    {
      title: t("footer.product"),
      links: SECTIONS.filter(({ key }) => key !== "changelog").map(({ key, href }) => ({
        label: t(`header.nav.${key}`),
        href,
      })),
    },
    {
      title: t("footer.demo"),
      links: [
        { label: t("footer.tryDemo"), href: DEMO, app: true },
        { label: t("footer.signIn"), href: "/sign-in", app: true },
      ],
    },
    {
      title: t("footer.project"),
      links: [
        { label: t("footer.plan"), href: external("blob/main/docs/plan.md") },
        { label: t("header.nav.changelog"), href: "#novedades" },
        { label: t("footer.decisions"), href: external("tree/main/docs/adr") },
      ],
    },
    {
      title: t("footer.resources"),
      links: [
        { label: t("footer.costModel"), href: external("blob/main/docs/domain.md") },
        { label: t("footer.glossary"), href: external("blob/main/docs/glossary.md") },
        { label: t("footer.designSystem"), href: "/design-system", app: true },
      ],
    },
    { title: t("footer.code"), links: [{ label: t("footer.github"), href: REPOSITORY }] },
  ];

  return (
    <footer aria-label={t("footer.label")} className="border-t border-white/8">
      <div className={cn(WRAP, "grid gap-12 py-16 md:grid-cols-[1fr_repeat(5,auto)] md:gap-16")}>
        <div className="flex flex-col justify-between gap-8">
          <Link href="/" aria-label={t("header.homeLink")} className="w-fit rounded-md">
            <Logo wordmark={false} />
          </Link>
          <nav aria-label={t("footer.language")} className="flex gap-1 text-small">
            {routing.locales.map((option) => (
              <Link
                key={option}
                href="/"
                locale={option}
                lang={option}
                hrefLang={option}
                aria-current={option === locale ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center rounded-full px-3",
                  option === locale
                    ? "bg-white/8 text-stage-ink"
                    : "text-stage-muted hover:text-stage-ink",
                )}
              >
                {t(`footer.languages.${option}`)}
              </Link>
            ))}
          </nav>
        </div>
        {columns.map(({ title, links }) => (
          <div key={title} className="flex flex-col gap-4">
            <h2 className="text-small font-landing-strong">{title}</h2>
            <ul className="flex flex-col gap-3">
              {links.map(({ label, href, app }) => (
                <li key={label}>
                  {app ? (
                    <Link href={href} className={LINK}>
                      {label}
                    </Link>
                  ) : (
                    <a href={href} className={LINK}>
                      {label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
