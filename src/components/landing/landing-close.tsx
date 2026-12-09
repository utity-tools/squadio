import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { PILL } from "./landing-header";
import { Lines } from "./landing-feature";
import { DEMO, REPOSITORY, WRAP } from "./landing-links";

/** The closing call: who Squadio is for, the demo and the repository. */
export function LandingClose() {
  const t = useTranslations("Landing.close");
  return (
    <section
      aria-labelledby="close-title"
      className={cn(WRAP, "flex flex-col items-center gap-10 pb-40 text-center")}
    >
      <h2
        id="close-title"
        className="text-[clamp(2.5rem,1.6rem+3vw,4rem)] leading-[1.06] font-[510] tracking-[-0.022em]"
      >
        <Lines text={t("title")} />
      </h2>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={DEMO} className={cn(PILL, "h-11 px-5 text-[0.875rem]")}>
          {t("tryDemo")}
        </Link>
        <a
          href={REPOSITORY}
          className="flex h-11 items-center rounded-full border border-white/8 bg-white/[0.04] px-5 text-[0.875rem] font-[510] hover:bg-white/8"
        >
          {t("repository")}
        </a>
      </div>
    </section>
  );
}
