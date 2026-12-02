"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Standalone } from "@/components/ui/standalone";
import { StatePanel } from "@/components/ui/state-panel";
import { Link } from "@/i18n/navigation";

type PageErrorProps = {
  error: unknown;
  retry: () => void;
  /** What failed to open: a page about the organization, or a scenario. */
  of?: "page" | "scenario";
  /** A way out besides the retry: Inicio, or the start page. None where the way out is the page. */
  exit?: "home" | "start";
  /** On a standalone page, outside the app's frame, as the page it stands for (P-06). */
  standalone?: boolean;
};

const EXITS = {
  home: { href: "/home", label: "toHome" },
  start: { href: "/", label: "toStart" },
} as const;

/**
 * A page that cannot be read (the database is down, a stored row is invalid), as the routes'
 * `error.tsx` show it (board «Errores», 3): never a silent or partial page, never the error's
 * details, a retry, a way out, and the server's reference, which matches its logs, to quote it.
 */
export function PageError({ error, retry, of = "page", exit, standalone }: PageErrorProps) {
  const t = useTranslations(of === "scenario" ? "ScenarioError" : "PageError");
  const tShared = useTranslations("ErrorPage");
  const reference = digestOf(error);

  const panel = (
    <StatePanel
      size="large"
      scene="broken"
      level={1}
      title={t("title")}
      text={t("description")}
      actions={
        <>
          <Button onClick={() => retry()}>{tShared("retry")}</Button>
          {exit && (
            <Button asChild variant="outline">
              <Link href={EXITS[exit].href}>{tShared(EXITS[exit].label)}</Link>
            </Button>
          )}
        </>
      }
      note={reference && <Reference value={reference} />}
    />
  );

  if (standalone) return <Standalone width="wide">{panel}</Standalone>;
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8 max-sm:p-4">
      <div className="w-full max-w-4xl">{panel}</div>
    </main>
  );
}

/** Errors from Server Components carry a digest that matches the server's logs; others, none. */
function digestOf(error: unknown): string | null {
  if (!(error instanceof Error) || !("digest" in error)) return null;
  return typeof error.digest === "string" && error.digest !== "" ? error.digest : null;
}

function Reference({ value }: { value: string }) {
  const t = useTranslations("ErrorPage");
  const [copied, setCopied] = useState(false);

  // The status clears after a moment, so a second copy is announced too.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = () => {
    // Without the clipboard (an insecure origin, a refusal) the reference stays there to select.
    navigator.clipboard?.writeText(value).then(
      () => setCopied(true),
      () => {},
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-small">
      <span>
        {t("reference")} <span className="font-mono select-all">{value}</span>
      </span>
      <span aria-hidden>·</span>
      <Button
        variant="link"
        size="xs"
        className="px-0 pointer-coarse:min-h-11"
        aria-label={t("copyReference")}
        onClick={copy}
      >
        {t("copy")}
      </Button>
      <span role="status" className="sr-only">
        {copied ? t("copied") : ""}
      </span>
    </div>
  );
}
