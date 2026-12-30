import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { WRAP } from "./landing-links";
import { ScrollWords } from "./spark";

/** What Squadio is, in two sentences; the second lights word by word as the page scrolls. */
export function LandingStatement() {
  const t = useTranslations("Landing.statement");
  return (
    <section className={cn(WRAP, "pt-[clamp(5rem,3rem+6vw,9rem)]")}>
      <p className="max-w-[34ch] text-landing-statement text-balance">
        {t("first")}
        <br />
        <ScrollWords text={t("second")} />
      </p>
    </section>
  );
}
