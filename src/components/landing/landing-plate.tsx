import Image from "next/image";
import { useFormatter, useLocale, useTranslations } from "next-intl";

import { useSummaryFormat } from "@/components/summary/summary-format";
import { PLATE, type PlateName, RENDERED, plateSrc } from "@/lib/landing/visuals";

// A feature's plate (ADR 0018): a still of the product, rendered from the engine's figures, which
// its accessible name gives in words. It loads lazily, below the fold, sized to the screen.

/** The landing's widest content (WRAP: 88 rem, less its padding), the plate's largest width. */
const SIZES = "(min-width: 88rem) 82rem, calc(100vw - 3rem)";

/** The words each plate's figures read as, from the record of what it was rendered with. */
function usePlateLabel(name: PlateName, project: string) {
  const t = useTranslations("Landing.plates");
  const format = useSummaryFormat();
  const dates = useFormatter();
  const date = (iso: string) =>
    dates.dateTime(new Date(`${iso}T00:00:00Z`), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const { squad, compare, dates: week } = RENDERED;

  switch (name) {
    case "squad":
      return t("squad", {
        project,
        amount: format.euros(squad.margin),
        percent: format.percent(squad.marginBasisPoints),
      });
    case "compare":
      return t("compare", {
        marginA: format.euros(compare.planA.margin),
        percentA: format.percent(compare.planA.marginBasisPoints),
        marginB: format.euros(compare.planB.margin),
        percentB: format.percent(compare.planB.marginBasisPoints),
        marginC: format.euros(compare.planC.margin),
        percentC: format.percent(compare.planC.marginBasisPoints),
        chosen: t(compare.chosen),
      });
    case "dates":
      return t("dates", {
        project,
        end: date(week.end),
        later: date(week.later),
        from: format.percent(week.from),
        amount: format.euros(week.to.margin),
        percent: format.percent(week.to.marginBasisPoints),
      });
    case "share":
      return t("share", { project });
  }
}

export function LandingPlate({ name, project }: { name: PlateName; project: string }) {
  const label = usePlateLabel(name, project);
  return (
    <Image
      src={plateSrc(name, useLocale())}
      alt={label}
      width={PLATE.width}
      height={PLATE.height}
      sizes={SIZES}
      loading="lazy"
      className="h-auto w-full rounded-xl border border-white/8 bg-stage shadow-[0_2rem_5rem_-1.5rem_rgb(0_0_0/70%)]"
    />
  );
}
