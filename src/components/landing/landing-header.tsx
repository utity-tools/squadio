import { useTranslations } from "next-intl";

import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { DEMO, REPOSITORY, SECTIONS, WRAP } from "./landing-links";
import { LandingMenu } from "./landing-menu";

/** A text link of the bar, and the bar's light button. */
export const BAR_LINK =
  "flex h-8 items-center rounded-full px-3 text-small text-stage-muted transition-colors hover:text-stage-ink";
export const PILL =
  "flex items-center rounded-full bg-stage-pill font-landing-strong text-stage transition-colors hover:bg-white";

/**
 * The landing's bar (ADR 0018): the logo on the left; on the right the sections and GitHub from
 * lg, a divider, «Entrar» and the demo. It sticks to the top over a blurred stage. Below lg the
 * sections move to the ☰ menu, and below sm «Entrar» too.
 */
export function LandingHeader() {
  const t = useTranslations("Landing.header");
  return (
    <header className="sticky top-0 z-20 border-b border-white/8 bg-stage/70 backdrop-blur-[1.25rem]">
      <div className={cn(WRAP, "flex h-[4.5rem] items-center justify-between gap-4")}>
        <Link href="/" aria-label={t("homeLink")} className="flex items-center rounded-md">
          <Logo />
        </Link>
        <div className="ms-auto flex items-center">
          <nav aria-label={t("nav.label")} className="flex items-center max-lg:hidden">
            {SECTIONS.map(({ key, href }) => (
              <a key={key} href={href} className={BAR_LINK}>
                {t(`nav.${key}`)}
              </a>
            ))}
            <a href={REPOSITORY} className={BAR_LINK}>
              {t("nav.github")}
            </a>
          </nav>
          <span aria-hidden className="mx-3 h-4 w-px bg-white/10 max-lg:hidden" />
          <div className="flex items-center gap-2">
            <Link href="/sign-in" className={cn(BAR_LINK, "max-sm:hidden")}>
              {t("signIn")}
            </Link>
            <Link href={DEMO} className={cn(PILL, "h-8 px-3 text-small")}>
              {t("tryDemo")}
            </Link>
            <LandingMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
