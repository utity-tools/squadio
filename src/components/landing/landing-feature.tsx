import { ArrowRightIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, type ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { DEMO, WRAP } from "./landing-links";
import { SparkLead } from "./spark";

/** A heading's lines, which the messages break with "\n"; a space keeps its name whole. */
export function Lines({ text }: { text: string }) {
  return text.split("\n").map((line, n) => (
    <Fragment key={n}>
      {n > 0 && " "}
      <span className="block">{line}</span>
    </Fragment>
  ));
}

/**
 * A feature section (ADR 0018): the heading on the left, the lead and the way to the demo on the
 * right, a panel of the product, and its four features in two columns.
 */
export function LandingFeature({
  id,
  title,
  lead,
  items,
  children,
}: {
  /** The section's anchor, which the header links. */
  id: string;
  /** Its heading, its lines broken with "\n". */
  title: string;
  /** Its lead, its key words already in <Key>. */
  lead: ReactNode;
  /** Its four features, two per column. */
  items: string[];
  children: ReactNode;
}) {
  const t = useTranslations("Landing.feature");
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-[4.5rem] border-t border-white/8 pt-[clamp(5rem,3rem+5vw,8rem)]"
    >
      <div className={cn(WRAP, "grid gap-8 lg:grid-cols-2 lg:gap-12")}>
        <h2
          id={`${id}-title`}
          className="text-[clamp(2rem,1.5rem+1.6vw,2.5rem)] leading-[1.1] font-[510] tracking-[-0.022em]"
        >
          <Lines text={title} />
        </h2>
        <div className="flex max-w-[30rem] flex-col gap-6">
          <SparkLead color="var(--color-stage-body)" className="text-[1.0625rem] leading-[1.6]">
            {lead}
          </SparkLead>
          <Link
            href={DEMO}
            className="inline-flex w-fit items-center gap-1.5 text-small text-stage-muted hover:text-stage-ink"
          >
            {t("tryIt")}
            <ArrowRightIcon aria-hidden className="size-3.5" />
          </Link>
        </div>
      </div>
      <div className={cn(WRAP, "mt-16 lg:mt-20")}>{children}</div>
      <div
        className={cn(WRAP, "grid gap-6 py-[clamp(4rem,3rem+3vw,6rem)] lg:grid-cols-2 lg:gap-12")}
      >
        <h3 id={`${id}-features`} className="text-small font-normal text-stage-faint">
          {t("list")}
        </h3>
        <ul
          aria-labelledby={`${id}-features`}
          className="grid grid-cols-1 gap-y-2 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-2"
        >
          {items.map((item) => (
            <li
              key={item}
              className="flex items-center gap-2 text-small text-stage-body sm:nth-[n+3]:border-s sm:nth-[n+3]:border-white/8 sm:nth-[n+3]:ps-8"
            >
              {item}
              <PlusIcon aria-hidden className="size-3 text-stage-faint" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
