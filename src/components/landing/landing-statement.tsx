import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { WRAP } from "./landing-links";
import { ScrollWords } from "./spark";

/** What Squadio is, in two sentences; the second lights word by word as the page scrolls. */
export function LandingStatement() {
  const t = useTranslations("Landing.statement");
  return (
    <section className={cn(WRAP, "pt-[clamp(5rem,3rem+6vw,9rem)]")}>
      <p className="max-w-[34ch] text-[clamp(1.5rem,1.1rem+1.3vw,2rem)] leading-[1.125] font-[510] tracking-[-0.022em] text-balance">
        {t("first")}
        <br />
        <ScrollWords text={t("second")} />
      </p>
    </section>
  );
}
