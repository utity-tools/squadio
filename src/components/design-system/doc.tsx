"use client";

import { LinkIcon } from "lucide-react";
import { useMessages, useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

import { Chip } from "@/components/ui/chip";
import { Link } from "@/i18n/navigation";
import {
  type PageSlug,
  SITE_PAGES,
  type SectionId,
  pagePath,
} from "@/lib/design-system/site-index";

/** A page of the site: its title, its sections and the pages around it. */
export function DocPage({ slug, children }: { slug: PageSlug; children: ReactNode }) {
  const t = useTranslations("DesignSystem");
  const at = SITE_PAGES.findIndex((page) => page.slug === slug);
  const before = SITE_PAGES[at - 1];
  const after = SITE_PAGES[at + 1];
  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-small text-muted-foreground">{t(`groups.${SITE_PAGES[at]!.group}`)}</p>
        <h1 className="text-page font-semibold">{t(`pages.${slug}.title`)}</h1>
        <p className="max-w-prose text-body text-muted-foreground">{t(`pages.${slug}.intro`)}</p>
      </header>
      {children}
      <nav aria-label={t("page.around")} className="grid grid-cols-2 gap-4 border-t pt-8">
        <span>{before && <Around label={t("page.previous")} slug={before.slug} />}</span>
        <span className="text-end">
          {after && <Around label={t("page.next")} slug={after.slug} />}
        </span>
      </nav>
    </>
  );
}

function Around({ label, slug }: { label: string; slug: PageSlug }) {
  const t = useTranslations("DesignSystem.pages");
  return (
    <Link href={pagePath(slug)} className="inline-flex flex-col rounded-sm hover:underline">
      <span className="text-caption text-muted-foreground">{label}</span>
      <span className="text-body font-semibold">{t(`${slug}.title`)}</span>
    </Link>
  );
}

type Words = { name: string; rules: string[]; build?: string[] };

/** A section: its name, code and state, its rules, the sample and what building it needs. */
export function Doc({ id, children }: { id: SectionId; children: ReactNode }) {
  const t = useTranslations("DesignSystem");
  const section = SITE_PAGES.flatMap((page) => [...page.sections]).find((each) => each.id === id)!;
  const { name, rules, build }: Words = useMessages().DesignSystem!.sections[id];
  return (
    <section
      id={id}
      // With its code: the app's own piece inside may be a region with the section's name.
      aria-labelledby={`${id}-title ${id}-code`}
      className="flex scroll-mt-20 flex-col gap-6 border-t pt-8"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <h2 id={`${id}-title`} className="text-title font-semibold">
            {name}
          </h2>
          <div className="flex shrink-0 items-center gap-3">
            <Chip tone={section.state === "available" ? "demo" : "draft"}>
              {t(`state.${section.state}`)}
            </Chip>
            <code id={`${id}-code`} className="font-mono text-caption text-muted-foreground">
              {section.code}
            </code>
            <a
              href={`#${id}`}
              aria-label={t("page.link", { name })}
              className="inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground pointer-coarse:size-11"
            >
              <LinkIcon aria-hidden className="size-4" />
            </a>
          </div>
        </div>
        <ul className="flex max-w-prose list-disc flex-col gap-1 ps-5 text-body text-muted-foreground">
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
      {build && (
        <div className="flex flex-col gap-1 border-s-2 ps-4 text-small">
          <h3 className="font-semibold">{t("page.build")}</h3>
          <ul className="flex max-w-prose flex-col gap-1 text-muted-foreground">
            {build.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** What may be wider than a phone scrolls in its own box, which the keyboard can reach. */
export function Scroll({ label, children }: { label: string; children: ReactNode }) {
  const t = useTranslations("DesignSystem.page");
  return (
    <div
      role="region"
      aria-label={t("table", { name: label })}
      tabIndex={0}
      className="overflow-x-auto rounded-lg"
    >
      {children}
    </div>
  );
}

/** One state of a piece, with its name under it. */
export function Sample({ name, children }: { name: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <figure aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      {children}
      <figcaption id={id} className="text-caption text-muted-foreground">
        {name}
      </figcaption>
    </figure>
  );
}
