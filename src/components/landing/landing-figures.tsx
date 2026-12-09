import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { FigureDrawing } from "./figure-drawing";
import { WRAP } from "./landing-links";

const FIGURES = [
  { key: "category", kind: 1 },
  { key: "live", kind: 2 },
  { key: "margin", kind: 3 },
] as const;

/** Three figures of the cost model, each an isometric drawing over its title and text. */
export function LandingFigures() {
  const t = useTranslations("Landing.figures");
  return (
    <section className={cn(WRAP, "pt-24 pb-[clamp(6rem,4rem+6vw,10rem)]")}>
      <ul className="grid md:grid-cols-3 md:divide-x md:divide-white/8">
        {FIGURES.map(({ key, kind }) => (
          <li key={key} className="flex flex-col gap-2 py-6 md:px-8 md:first:ps-0 md:last:pe-0">
            <div className="flex h-[15rem] items-center justify-center lg:h-[17rem]">
              <FigureDrawing kind={kind} />
            </div>
            <h2 className="text-[0.9375rem] font-[510]">{t(`${key}.title`)}</h2>
            <p className="max-w-[34ch] text-[0.9375rem] leading-6 text-stage-muted">
              {t(`${key}.text`)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
