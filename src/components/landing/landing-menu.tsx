"use client";

import { MenuIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type MouseEvent, useEffect, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { inter } from "./landing-font";

import { DEMO, REPOSITORY, SECTIONS } from "./landing-links";

/**
 * Below lg the landing's bar keeps the logo and the demo, and a ☰ button opens the rest: a
 * full-screen panel, as dark as the page (ADR 0018), with the sections and GitHub in big rows and
 * the two actions at the end, in reach of the thumb. A modal dialog: it traps the focus, closes
 * with Escape and gives the focus back to the button. Following a link closes it, and the page
 * scrolls to the section.
 */
export function LandingMenu() {
  const t = useTranslations("Landing.header");
  const [open, setOpen] = useState(false);

  // From lg the bar shows the sections again, so the panel closes.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const closeWhenWide = () => {
      if (wide.matches) setOpen(false);
    };
    wide.addEventListener("change", closeWhenWide);
    return () => {
      wide.removeEventListener("change", closeWhenWide);
    };
  }, []);

  function closeOnLink(event: MouseEvent) {
    // Not a link opened in a new tab or window: the page stays, and so does the panel.
    const elsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0;
    if (!elsewhere && event.target instanceof Element && event.target.closest("a[href]")) {
      setOpen(false);
    }
  }

  const row =
    "flex min-h-13 items-center border-b border-white/8 px-1 text-landing-menu text-stage-body hover:text-stage-ink";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={t("menu.open")}
          className="grid size-11 place-items-center rounded-full text-stage-muted transition-colors hover:text-stage-ink lg:hidden"
        >
          <MenuIcon aria-hidden className="size-5" />
        </button>
      </SheetTrigger>
      <SheetContent
        data-theme="dark"
        closeLabel={t("menu.close")}
        aria-describedby={undefined}
        onClick={closeOnLink}
        className={cn(
          inter.variable,
          "inset-0 w-full gap-0 border-s-0 bg-stage p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] font-landing text-stage-ink shadow-none",
        )}
      >
        <div className="flex min-h-[4.5rem] items-center border-b border-white/8 px-6 pe-14">
          <SheetTitle className="sr-only">{t("menu.title")}</SheetTitle>
          <Logo />
        </div>
        <nav aria-label={t("nav.label")} className="flex flex-col px-6 py-3">
          {SECTIONS.map(({ key, href }) => (
            <a key={key} href={href} className={row}>
              {t(`nav.${key}`)}
            </a>
          ))}
          <a href={REPOSITORY} className={row}>
            {t("nav.github")}
          </a>
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t border-white/8 p-6">
          <Link
            href={DEMO}
            className="flex h-12 items-center justify-center rounded-full bg-stage-pill text-landing-body font-landing-strong text-stage hover:bg-white"
          >
            {t("tryDemo")}
          </Link>
          <Link
            href="/sign-in"
            className={cn(
              "flex h-12 items-center justify-center rounded-full border border-white/8 bg-white/[0.04] text-landing-body font-landing-strong hover:bg-white/8",
            )}
          >
            {t("signIn")}
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
