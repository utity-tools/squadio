import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { BackgroundFilm } from "@/components/film/background-film";
import { ROLE_COVERED } from "@/components/film/films";
import { Link } from "@/i18n/navigation";

// The sign-in page's frame (ADR 0018, amended 2026-12-10): always dark, over the «Rol cubierto»
// film. On a wide screen the brand's words sit in its empty top left, clear of the gesture in the
// middle, and the card floats on the right, below the film's decision box. A tablet keeps the film behind a centred
// card; a phone has neither film nor brand words, only the logo, the card and the footer.

type SignInFrameProps = {
  /** What the card holds: its title, what it says and what it offers. */
  children: ReactNode;
  /**
   * The quiet line under the card. Hidden when what it holds is empty, and while it streams, when
   * React leaves a <template> in its place: an empty line would push the card up.
   */
  note: ReactNode;
};

export function SignInFrame({ children, note }: SignInFrameProps) {
  const t = useTranslations("SignIn.brand");
  const home = useTranslations("Standalone");

  return (
    <div
      data-theme="dark"
      data-stage
      className="relative isolate flex min-h-dvh flex-1 flex-col bg-stage text-foreground"
    >
      {/* Anchored top right, so the film's decision box stays in view however the screen crops. */}
      <BackgroundFilm film={ROLE_COVERED} className="object-right-top" />
      {/* The floor darkens in the top left and along the bottom, where the words sit. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden bg-radial-[at_0%_0%] from-stage/85 to-transparent to-55% lg:block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-1/3 bg-linear-to-t from-stage/80 to-transparent md:block"
      />

      {/* On a wide screen, three rows: the logo and the footer as tall as each other, so the
          brand's words and the card, side by side in the middle one, sit on the page's middle. */}
      <div className="relative flex flex-1 flex-col gap-12 px-6 py-8 md:px-12 lg:grid lg:grid-cols-[minmax(0,1fr)_27.5rem] lg:grid-rows-[2rem_1fr_2rem] lg:gap-x-16 lg:gap-y-0 lg:px-16 lg:py-12">
        <header className="flex items-center lg:col-span-2">
          <Link href="/" aria-label={home("logo")} className="tap-area flex w-fit rounded-md">
            {/* A touch larger than the app's, as the page's one mark. */}
            <Logo className="[&>span]:text-title [&>svg]:size-7" />
          </Link>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center lg:col-span-2 lg:grid lg:grid-cols-subgrid lg:items-center">
          <div data-slot="sign-in-words" className="hidden max-w-[30rem] flex-col gap-4 lg:flex">
            <p className="font-heading text-display font-semibold text-balance">{t("title")}</p>
            <p className="text-heading text-pretty text-muted-foreground">{t("lead")}</p>
          </div>
          {/* The note hangs under the card, so the card alone is centred. */}
          <div className="relative flex w-full max-w-standalone flex-col gap-6">
            <div data-slot="sign-in-card" className="flex flex-col">
              {children}
            </div>
            <p
              data-slot="sign-in-note"
              className="text-center text-small text-balance text-muted-foreground empty:hidden has-[>template]:hidden lg:absolute lg:inset-x-0 lg:top-full lg:mt-6"
            >
              {note}
            </p>
          </div>
        </main>

        <footer className="flex items-end justify-center text-small text-muted-foreground lg:col-span-2 lg:justify-start">
          {t("copyright")}
        </footer>
      </div>
    </div>
  );
}
