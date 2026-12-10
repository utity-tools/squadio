import { ArrowRightIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { BackgroundFilm } from "@/components/film/background-film";
import { liveFiguresFilm } from "@/components/film/films";
import { useSummaryFormat } from "@/components/summary/summary-format";
import type { LandingScenes } from "@/lib/landing/scenes";
import { RENDERED } from "@/lib/landing/visuals";
import { cn } from "@/lib/utils";

import { WRAP } from "./landing-links";
import { Key, SparkLead } from "./spark";

/**
 * The hero (ADR 0018): the film «Cifras vivas» fills it, and over its empty lower part sit the
 * heading, the lead with its key words in the spark and the news that leads to the scenarios:
 * centred on a phone, low on the left on a desktop.
 */
export function LandingHero({ scenes }: { scenes: LandingScenes }) {
  const t = useTranslations("Landing.hero");
  return (
    <section
      aria-labelledby="landing-title"
      className="relative flex min-h-[calc(100svh-4.5rem)] flex-col justify-end overflow-hidden md:min-h-[min(calc(100svh-4.5rem),56.25vw)]"
    >
      <HeroFilm project={scenes.project.name} />
      <div
        className={cn(
          WRAP,
          "relative flex flex-col items-center pt-24 pb-[clamp(3rem,1rem+4vw,6rem)] text-center md:items-start md:text-start",
        )}
      >
        <h1
          id="landing-title"
          className="max-w-[20ch] text-[clamp(2.5rem,1.6rem+3vw,3.5rem)] leading-[1.1] font-[510] tracking-[-0.022em] text-balance"
        >
          {t("title")}
        </h1>
        <SparkLead
          color="var(--color-stage-muted)"
          className="mt-6 max-w-[48ch] text-[0.9375rem] leading-6"
        >
          {t.rich("lead", { key: (chunks) => <Key>{chunks}</Key> })}
        </SparkLead>
        <a
          href="#escenarios"
          className="mt-4 inline-flex items-center gap-1.5 text-small text-stage-muted hover:text-stage-ink"
        >
          <span className="text-stage-ink">{t("new")}</span>
          {t("newLink")}
          <ArrowRightIcon aria-hidden className="size-3.5" />
        </a>
      </div>
    </section>
  );
}

/**
 * The film behind the hero, named with the figures its last frame shows. It plays once, on phones
 * too; before it plays, and with reduced motion, a frame of it stands in. A shade from below keeps
 * the words over it legible and lets it fade into the page.
 */
function HeroFilm({ project }: { project: string }) {
  const t = useTranslations("Landing.hero");
  const format = useSummaryFormat();
  const film = liveFiguresFilm(useLocale());
  return (
    <div
      role="img"
      aria-label={t("film", {
        project,
        amount: format.euros(RENDERED.hero.margin),
        percent: format.percent(RENDERED.hero.marginBasisPoints),
      })}
      className="absolute inset-0"
    >
      <BackgroundFilm film={film} phones className="object-[68%_40%] md:object-center" />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_top,var(--color-stage)_0%,color-mix(in_oklab,var(--color-stage)_80%,transparent)_35%,transparent_65%)] md:bg-[linear-gradient(to_top,var(--color-stage)_0%,color-mix(in_oklab,var(--color-stage)_70%,transparent)_22%,transparent_50%),linear-gradient(to_right,color-mix(in_oklab,var(--color-stage)_75%,transparent)_0%,transparent_50%)]"
      />
    </div>
  );
}
