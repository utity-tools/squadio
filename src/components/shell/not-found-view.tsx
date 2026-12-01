import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";
import { Link } from "@/i18n/navigation";
import { GUIDE_SCENARIO_ID } from "@/lib/demo/demo-ids";

// Board «Errores», 2: a header to go on from, the tree with a place missing (the page's only
// wink; the words stay serious) and two ways out, home and the demo. A route's own page not found
// may add one more; the app's stays static, so the page that called notFound() sets its title.
export function NotFoundView({ children }: { children?: ReactNode }) {
  const t = useTranslations("NotFound");

  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="flex min-h-14 items-center border-b bg-background px-4 py-2">
        <Link href="/" aria-label={t("logo")} className="rounded-md">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center p-8 max-sm:p-4">
        <div className="w-full max-w-4xl">
          <StatePanel
            size="large"
            scene="missing"
            level={1}
            code={t("code")}
            title={t("title")}
            text={t("description")}
            actions={
              <>
                <Button asChild>
                  <Link href="/">{t("back")}</Link>
                </Button>
                <Button asChild variant="outline">
                  {/* A visitor with a copy is sent on to their copy (ADR 0011). */}
                  <Link href={`/scenarios/${GUIDE_SCENARIO_ID}`}>{t("demo")}</Link>
                </Button>
                {children}
              </>
            }
          />
        </div>
      </main>
    </div>
  );
}
