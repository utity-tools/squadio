import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { RELEASES, releaseStatus } from "@/lib/landing/changelog";
import { cn } from "@/lib/utils";

import { REPOSITORY, WRAP } from "./landing-links";
import { SPARK } from "./spark";

/**
 * «Novedades» (ADR 0018): the last four versions on a line, newest first. Each says whether it
 * was published, with a tick and its date, or is in progress, with a dot in the spark.
 */
export function LandingChangelog() {
  const t = useTranslations("Landing.changelog");
  const format = useFormatter();
  return (
    <section
      id="novedades"
      aria-labelledby="novedades-title"
      className="scroll-mt-[4.5rem] border-t border-white/8 py-[clamp(5rem,3rem+5vw,8rem)]"
    >
      <div className={WRAP}>
        <h2
          id="novedades-title"
          className="text-[clamp(2rem,1.5rem+1.6vw,2.5rem)] leading-[1.1] font-[510] tracking-[-0.022em]"
        >
          {t("title")}
        </h2>
        <ol className="relative mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          <span
            aria-hidden
            className="absolute inset-x-0 top-[0.6875rem] h-px bg-white/8 max-lg:hidden"
          />
          {RELEASES.map((release) => {
            const { version, key, published } = release;
            const inProgress = releaseStatus(release) === "inProgress";
            return (
              <li key={version} className="relative flex flex-col gap-2">
                <div className="mb-5 flex items-center gap-2.5">
                  {inProgress ? (
                    <span
                      aria-hidden
                      className="relative grid size-[1.375rem] place-items-center rounded-full bg-stage"
                    >
                      <span className="absolute inset-0 animate-ping rounded-full bg-spark-via/30 motion-reduce:animate-none" />
                      <span className="size-2 rounded-full" style={{ backgroundImage: SPARK }} />
                    </span>
                  ) : (
                    <span
                      aria-hidden
                      className="grid size-[1.375rem] place-items-center rounded-full border border-white/10 bg-stage"
                    >
                      <CheckIcon className="size-3 text-stage-muted" />
                    </span>
                  )}
                  <span className="bg-stage pe-2 text-small font-[510] tabular-nums">
                    {version}
                  </span>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-caption whitespace-nowrap",
                      inProgress
                        ? "border-spark-via/40 bg-spark-via/10 text-spark-tint"
                        : "border-white/8 bg-stage text-stage-muted",
                    )}
                  >
                    {inProgress ? t("inProgress") : t("published")}
                  </span>
                </div>
                <h3 className="text-[0.9375rem] font-[510]">{t(`${key}.title`)}</h3>
                <p className="line-clamp-2 text-[0.9375rem] leading-6 text-stage-muted">
                  {t(`${key}.text`)}
                </p>
                <span className="mt-2 text-small text-stage-faint">
                  {published === null
                    ? t("soon")
                    : t("publishedOn", {
                        date: format.dateTime(new Date(`${published}T00:00:00Z`), {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "UTC",
                        }),
                      })}
                </span>
              </li>
            );
          })}
        </ol>
        <a
          href={`${REPOSITORY}/releases`}
          className="mt-14 inline-flex items-center gap-1.5 text-small text-stage-muted hover:text-stage-ink"
        >
          {t("all")}
          <ArrowRightIcon aria-hidden className="size-3.5" />
        </a>
      </div>
    </section>
  );
}
