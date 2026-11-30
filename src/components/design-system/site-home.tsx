"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { SITE_PAGES, pagePath } from "@/lib/design-system/site-index";

const code = (chunks: ReactNode) => <code className="font-mono text-caption">{chunks}</code>;

/** The site's introduction: its principles, its pages and how to read them. */
export function SiteHome() {
  const t = useTranslations("DesignSystem");
  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="text-page font-semibold">{t("home.title")}</h1>
        <p className="max-w-prose text-body text-muted-foreground">{t("home.lead")}</p>
      </header>
      <section aria-labelledby="principles" className="flex flex-col gap-4 border-t pt-8">
        <h2 id="principles" className="text-title font-semibold">
          {t("home.principles")}
        </h2>
        <dl className="grid gap-x-8 gap-y-6 md:grid-cols-2">
          {(["coherence", "consequence", "accessibility", "privacy"] as const).map((key) => (
            <div key={key} className="flex flex-col gap-1">
              <dt className="text-body font-semibold">{t(`home.principle.${key}.name`)}</dt>
              <dd className="text-body text-muted-foreground">{t(`home.principle.${key}.text`)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="contents" className="flex flex-col gap-4 border-t pt-8">
        <h2 id="contents" className="text-title font-semibold">
          {t("home.contents")}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {SITE_PAGES.map(({ slug, sections }) => (
            <Link
              key={slug}
              href={pagePath(slug)}
              className="flex flex-col gap-1 rounded-lg border bg-card p-4 hover:bg-subtle"
            >
              <span className="flex items-baseline justify-between gap-4">
                <span className="text-heading font-semibold">{t(`pages.${slug}.title`)}</span>
                <span className="text-caption whitespace-nowrap text-muted-foreground tabular-nums">
                  {t("home.sections", { count: sections.length })}
                </span>
              </span>
              <span className="text-small text-muted-foreground">{t(`pages.${slug}.intro`)}</span>
            </Link>
          ))}
        </div>
      </section>
      <section aria-labelledby="using" className="flex flex-col gap-4 border-t pt-8">
        <h2 id="using" className="text-title font-semibold">
          {t("home.using")}
        </h2>
        <ul className="flex max-w-prose list-disc flex-col gap-1 ps-5 text-body text-muted-foreground">
          <li>{t.rich("home.use.tokens", { code })}</li>
          <li>{t("home.use.state")}</li>
          <li>{t("home.use.data")}</li>
          <li>{t("home.use.code")}</li>
        </ul>
      </section>
    </>
  );
}
