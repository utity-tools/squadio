import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// The standalone page (ADR 0017): a page outside the app's frame, for one request or one fact.
// The logo, which leads home, one card and a quiet line below, on the subtle surface.

type StandaloneProps = {
  /** The quiet line under the card, such as who is signed in. Hidden when what it holds is empty. */
  footer?: ReactNode;
  /** `wide` gives a state's drawing room to sit beside its words. */
  width?: "standalone" | "wide";
  /**
   * Drawn inside another page, as the design system shows it: no `main`, at its content's height,
   * and the logo is only drawn, so the page does not gain links home.
   */
  inline?: boolean;
  children: ReactNode;
};

const WIDTHS = { standalone: "max-w-standalone", wide: "max-w-dialog-wide" } as const;

/** The page itself. Its card is a `StandaloneCard`, or a `StatePanel` at the wide width. */
export function Standalone({ footer, width = "standalone", inline, children }: StandaloneProps) {
  const t = useTranslations("Standalone");
  // On its own page every part sits in a landmark; inside another page, that page has them.
  const Content = inline ? "div" : "main";
  const Foot = inline ? "p" : "footer";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-6 bg-subtle px-4 py-12",
        inline ? "min-w-0 rounded-lg border" : "min-h-dvh flex-1",
      )}
    >
      {inline ? (
        <Logo />
      ) : (
        <header>
          <Link href="/" aria-label={t("logo")} className="tap-area flex rounded-md">
            <Logo />
          </Link>
        </header>
      )}
      <Content className={cn("flex w-full flex-col", WIDTHS[width])}>{children}</Content>
      {footer && (
        <Foot
          data-slot="standalone-footer"
          className={cn(
            "text-center text-small text-balance text-muted-foreground empty:hidden",
            WIDTHS[width],
          )}
        >
          {footer}
        </Foot>
      )}
    </div>
  );
}

type StandaloneCardProps = {
  title: ReactNode;
  /** The title's level: 1 on its own page, lower where another page draws it. */
  level?: 1 | 2 | 3;
  /** What it asks or says, under the title; a part read later can stream into it. */
  description?: ReactNode;
  /** `glass` lets a page's background film show through, blurred (the sign-in page). */
  surface?: "solid" | "glass";
  children?: ReactNode;
};

const SURFACES = {
  solid: "bg-card",
  glass: "bg-card/75 shadow-(--elevation-lg) backdrop-blur-xl",
} as const;

/** The card: the page's title, centred, and what to do below it. */
export function StandaloneCard({
  title,
  level = 1,
  description,
  surface = "solid",
  children,
}: StandaloneCardProps) {
  const Title = `h${level}` as const;
  return (
    <div
      className={cn(
        "flex flex-col gap-6 rounded-xl border px-6 py-8 text-card-foreground",
        SURFACES[surface],
      )}
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <Title className="font-heading text-page font-semibold text-balance">{title}</Title>
        {description && (
          <p className="text-center text-body text-balance text-muted-foreground">{description}</p>
        )}
      </div>
      {children && <div className="flex flex-col gap-2">{children}</div>}
    </div>
  );
}
