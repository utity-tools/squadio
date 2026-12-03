"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { focusFirst } from "@/components/decisions/focus";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import type { LoadedRevision } from "@/db/load-revision";
import { Link } from "@/i18n/navigation";

import { ChooseRevision, type ChooseRevisionProps } from "./choose-revision";
import { REVISION_NAME_ID } from "./revision-header";

/** The box's id: choosing the revision moves the focus there. */
export const REVISION_DECISION_ID = "revision-decision";

export type RevisionDecisionProps = {
  revision: Pick<LoadedRevision, "id" | "number" | "latest" | "chosen" | "scenario">;
  /** Saved without a team: nothing to choose. */
  empty: boolean;
  /** The page's query, `?access=none` or empty, kept on the link. */
  query: string;
  /** «Elegir esta revisión», where the page offers it: with rate access, to whoever may choose. */
  choose?: Omit<ChooseRevisionProps, "revisionId" | "number" | "onChosen">;
};

/**
 * Where a revision stands, in its card (ADR 0017, 2026-12-03; the design system's I-08): the chosen
 * one, the project's commitment; one saved without a team, which cannot be chosen; or a read-only
 * one, which says when the scenario has a newer or another chosen revision, links to it, and offers
 * to choose it. Once the page shows it chosen, the focus goes to the box, or to the bar's name with
 * the panel hidden, and a status says so. Open data: it shows with or without rate access.
 */
export function RevisionDecision({ revision, empty, query, choose }: RevisionDecisionProps) {
  const t = useTranslations("RevisionPage");
  const choice = useTranslations("ChooseRevision");
  const { number, latest, chosen } = revision;
  const isChosen = chosen?.id === revision.id;
  // Set once a choice is made; the page may show it chosen before or after the action answers,
  // so either one runs the effect.
  const made = useRef(false);
  const [choices, setChoices] = useState(0);
  const status = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!made.current || !isChosen) return;
    made.current = false;
    focusFirst([REVISION_DECISION_ID, REVISION_NAME_ID]);
    if (status.current) status.current.textContent = choice("chosen", { number });
  }, [choices, isChosen, number, choice]);

  const newer = latest.id !== revision.id;
  const other = chosen && !isChosen ? chosen : null;
  // The revisions to see instead, each named once: the newest one, then the chosen one.
  const see = [newer ? latest : null, other && other.id !== latest.id ? other : null].filter(
    (link) => link !== null,
  );
  const state = isChosen ? "chosen" : empty ? "empty" : "readOnly";
  const detail =
    state !== "readOnly"
      ? t(`decision.${state}.detail`, { project: revision.scenario.project.name })
      : [
          newer && t("newer"),
          other && t("chosenOther", { number: other.number }),
          !newer && !other && t("decision.readOnly.detail"),
        ]
          .filter(Boolean)
          .join(" ");
  const offered = choose && state === "readOnly";

  return (
    <>
      <p ref={status} role="status" className="sr-only" />
      <DecisionBox
        id={REVISION_DECISION_ID}
        tone={isChosen ? "chosen" : "draft"}
        title={t(`decision.${state}.title`, { number })}
        detail={detail}
        actions={
          (see.length > 0 || offered) && (
            <>
              {see.map((link) => (
                <Button key={link.id} asChild variant="outline" size="sm">
                  <Link href={`/revisions/${link.id}${query}`}>
                    {t("latest", { number: link.number })}
                  </Link>
                </Button>
              ))}
              {offered && (
                <ChooseRevision
                  {...choose}
                  revisionId={revision.id}
                  number={number}
                  onChosen={() => {
                    made.current = true;
                    setChoices((count) => count + 1);
                  }}
                />
              )}
            </>
          )
        }
      />
    </>
  );
}
