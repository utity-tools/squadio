import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { DOCUMENTED_DECISIONS } from "@/lib/landing/changelog";
import { cn } from "@/lib/utils";

import { REPOSITORY, WRAP } from "./landing-links";

/** The soft S-arrow drawn large, a watermark behind the first principle. */
const MARK =
  "M8 25.892C8 24.12 9.002 22.499 10.587 21.706L45.907 4.046C47.225 3.388 48.775 3.388 50.093 4.046L85.413 21.706C86.998 22.499 88 24.12 88 25.892L88 36.793C88 38.726 85.966 39.983 84.237 39.119L49.368 21.684C48.507 21.253 47.493 21.253 46.632 21.684L25.692 32.154C24.655 32.673 24 33.732 24 34.891L24 38.249C24 39.513 25.33 40.335 26.46 39.77L45.907 30.046C47.225 29.388 48.775 29.388 50.093 30.046L85.413 47.706C86.998 48.499 88 50.12 88 51.892L88 88.793C88 90.726 85.966 91.983 84.237 91.119L49.368 73.684C48.507 73.253 47.493 73.253 46.632 73.684L11.763 91.119C10.034 91.983 8 90.726 8 88.793L8 77.892C8 76.12 9.002 74.499 10.587 73.706L45.907 56.046C47.225 55.388 48.775 55.388 50.093 56.046L69.54 65.77C70.67 66.335 72 65.513 72 64.249L72 60.891C72 59.732 71.345 58.673 70.308 58.154L49.368 47.684C48.507 47.253 47.493 47.253 46.632 47.684L11.763 65.119C10.034 65.983 8 64.726 8 62.793Z";

const QUOTE =
  "relative text-[clamp(1.5rem,1.1rem+1.3vw,2rem)] leading-[1.15] font-[510] tracking-[-0.022em]";

/**
 * Two principles where a product page quotes its customers: no individual salaries, and pending,
 * never zero; then how many decisions the project documents, with the way to read them.
 */
export function LandingPrinciples() {
  const t = useTranslations("Landing.principles");
  return (
    <section className={cn(WRAP, "pb-[clamp(6rem,4rem+6vw,10rem)]")}>
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <figure className="relative flex min-h-[26rem] flex-col justify-between overflow-hidden rounded-2xl bg-[linear-gradient(135deg,var(--color-principle-from),var(--color-principle-via)_55%,var(--color-principle-to))] p-8 text-stage md:p-10">
          <svg
            aria-hidden
            viewBox="0 0 96 96"
            className="pointer-events-none absolute -right-16 -bottom-20 size-[28rem] text-white/50"
          >
            <path fill="currentColor" d={MARK} />
          </svg>
          <blockquote className={cn(QUOTE, "max-w-[24ch]")}>{t("privacy.quote")}</blockquote>
          <figcaption className="relative flex flex-col text-small">
            <span className="font-[510]">{t("privacy.label")}</span>
            <span>{t("privacy.source")}</span>
          </figcaption>
        </figure>
        <figure className="flex min-h-[26rem] flex-col justify-between rounded-2xl bg-brand-solid p-8 text-brand-solid-foreground md:p-10">
          <blockquote className={cn(QUOTE, "max-w-[20ch]")}>{t("pending.quote")}</blockquote>
          <figcaption className="flex flex-col text-small">
            <span className="font-[510]">{t("pending.label")}</span>
            <span>{t("pending.source")}</span>
          </figcaption>
        </figure>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-small text-stage-muted">
        <p>
          {t.rich("open", {
            count: DOCUMENTED_DECISIONS,
            strong: (chunks) => <span className="text-stage-ink">{chunks}</span>,
          })}
        </p>
        <a
          href={`${REPOSITORY}/tree/main/docs/adr`}
          className="inline-flex items-center gap-1.5 hover:text-stage-ink"
        >
          {t("read")}
          <ArrowRightIcon aria-hidden className="size-3.5" />
        </a>
      </div>
    </section>
  );
}
