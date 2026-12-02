import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// The standalone page (ADR 0017): a page outside the app's frame, for one request or one fact.
// The logo, which leads home, one card and a quiet line below, on the subtle surface. Every part
// sits in a landmark: the logo in a banner, the line in the page's foot.

type StandaloneProps = {
  /** The quiet line under the card, such as who is signed in. Hidden when what it holds is empty. */
  footer?: ReactNode;
  /** `wide` gives a state's drawing room to sit beside its words. */
  width?: "standalone" | "wide";
  children: ReactNode;
};

const WIDTHS = { standalone: "max-w-standalone", wide: "max-w-dialog-wide" } as const;

/** The page itself. Its card is a `StandaloneCard`, or a `StatePanel` at the wide width. */
export function Standalone({ footer, width = "standalone", children }: StandaloneProps) {
  const t = useTranslations("Standalone");

  return (
    <div className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-6 bg-subtle px-4 py-12">
      <header>
        <Link href="/" aria-label={t("logo")} className="flex rounded-md">
          <Logo />
        </Link>
      </header>
      <main className={cn("flex w-full flex-col", WIDTHS[width])}>{children}</main>
      {footer && (
        <footer
          data-slot="standalone-footer"
          className={cn(
            "text-center text-small text-balance text-muted-foreground empty:hidden",
            WIDTHS[width],
          )}
        >
          {footer}
        </footer>
      )}
    </div>
  );
}

type StandaloneCardProps = {
  title: ReactNode;
  /** What it asks or says, under the title. A part read later can bring its own. */
  description?: ReactNode;
  children?: ReactNode;
};

/** The card: the page's title, centred, and what to do below it. */
export function StandaloneCard({ title, description, children }: StandaloneCardProps) {
  return (
    <div className="flex flex-col gap-6 rounded-xl border bg-card px-6 py-8 text-card-foreground">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="font-heading text-page font-semibold text-balance">{title}</h1>
        {description && <StandaloneDescription>{description}</StandaloneDescription>}
      </div>
      {children && <div className="flex flex-col gap-2">{children}</div>}
    </div>
  );
}

/** The card's description, for a part of the card that is read later and brings its own. */
export function StandaloneDescription({ children }: { children: ReactNode }) {
  return <p className="text-center text-body text-balance text-muted-foreground">{children}</p>;
}
