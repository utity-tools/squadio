import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { WRAP } from "./landing-links";
import { TECH_LOGOS } from "./tech-logos";

/** The stack strip, each tool's mark and name in one grey (marks from simple-icons, CC0). */
export function LandingStack() {
  const t = useTranslations("Landing.stack");
  return (
    <section aria-label={t("label")} className={cn(WRAP, "pt-20 pb-6")}>
      <ul className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
        {TECH_LOGOS.map(({ name, d }) => (
          <li
            key={name}
            className="flex items-center gap-2.5 text-[1.375rem] font-[590] tracking-[-0.03em] whitespace-nowrap text-stage-body"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0">
              <path fill="currentColor" d={d} />
            </svg>
            {name}
          </li>
        ))}
      </ul>
    </section>
  );
}
