import { ArrowRightIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { BackgroundFilm } from "@/components/film/background-film";
import { liveFiguresFilm } from "@/components/film/films";
import { useSummaryFormat } from "@/components/summary/summary-format";
import { type LandingScenes, editorScenes } from "@/lib/landing/scenes";
import { RENDERED } from "@/lib/landing/visuals";
import { cn } from "@/lib/utils";

import { LandingEditor } from "./landing-editor";
import { WRAP } from "./landing-links";
import { Key, SparkLead } from "./spark";

/** The surface Plan A sits on, film or editor. */
const FRAME =
  "rounded-2xl border border-white/8 bg-stage-raised p-2 shadow-[0_2.5rem_6rem_-1rem_rgb(0_0_0/80%)]";

/**
 * The hero (ADR 0018): the heading, the lead with its key words in the spark, the news that leads
 * to the scenarios, and Plan A on its own surface over a grey floor light: the film «Cifras vivas»
 * on a desktop, the live editor on a phone, where a film has no room.
 */
export function LandingHero({ scenes }: { scenes: LandingScenes }) {
  const t = useTranslations("Landing.hero");
  return (
    <section aria-labelledby="landing-title" className="relative">
      <div className={cn(WRAP, "pt-[clamp(5rem,3rem+8vw,10.5rem)]")}>
        <h1
          id="landing-title"
          className="text-[clamp(2.5rem,1.6rem+3vw,3.5rem)] leading-[1.1] font-[510] tracking-[-0.022em] text-balance"
        >
          {t("title")}
        </h1>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <SparkLead
            color="var(--color-stage-muted)"
            className="max-w-[48ch] text-[0.9375rem] leading-6"
          >
            {t.rich("lead", { key: (chunks) => <Key>{chunks}</Key> })}
          </SparkLead>
          <a
            href="#escenarios"
            className="inline-flex items-center gap-1.5 text-small text-stage-muted hover:text-stage-ink"
          >
            <span className="text-stage-ink">{t("new")}</span>
            {t("newLink")}
            <ArrowRightIcon aria-hidden className="size-3.5" />
          </a>
        </div>
      </div>
      {/* The stage's floor light: grey rising from below the product, ending in a soft edge. */}
      <div className="relative mt-14">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-2 top-[12%] bottom-0 rounded-b-[1rem] bg-[radial-gradient(ellipse_60%_70%_at_50%_100%,color-mix(in_oklab,var(--color-stage-floor)_55%,transparent),color-mix(in_oklab,var(--color-stage-floor)_14%,transparent)_50%,transparent_80%),linear-gradient(to_bottom,transparent,color-mix(in_oklab,var(--color-stage-floor)_8%,transparent))]"
        />
        <div className={cn(WRAP, "relative max-w-[92rem] pb-[clamp(4rem,2rem+5vw,7rem)] lg:px-6")}>
          <HeroFilm project={scenes.project.name} />
          <div className={cn(FRAME, "md:hidden")}>
            <LandingEditor
              scenes={editorScenes(scenes)}
              figures={scenes.planA}
              assemble
              className="rounded-lg border-white/8"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The film in the hero's frame, named with the figures its last frame shows. It plays once; before
 * it plays, and with reduced motion, a frame of it stands in.
 */
function HeroFilm({ project }: { project: string }) {
  const t = useTranslations("Landing.editor");
  const format = useSummaryFormat();
  const film = liveFiguresFilm(useLocale());
  return (
    <div
      role="img"
      aria-label={t("label", {
        project,
        amount: format.euros(RENDERED.hero.margin),
        percent: format.percent(RENDERED.hero.marginBasisPoints),
      })}
      className={cn(FRAME, "hidden md:block")}
    >
      <div className="relative aspect-video overflow-hidden rounded-lg bg-stage">
        <BackgroundFilm film={film} />
      </div>
    </div>
  );
}
