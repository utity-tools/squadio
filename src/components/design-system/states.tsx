"use client";

import { cn } from "@/lib/utils";
import { WifiIcon, WifiOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import type { SceneName } from "@/components/ui/scene";
import { StatePanel } from "@/components/ui/state-panel";
import { Doc } from "./doc";

const useSay = () => useTranslations("DesignSystem.samples.states");
type Say = ReturnType<typeof useSay>;

// ---------------------------------------------------------------- states

const errorsOf = (t: Say) =>
  ({
    missing: {
      scene: "missing",
      code: t("error404"),
      title: t("thisPageDoesNotExist"),
      text: t("theAddressMayBeWrong"),
      actions: [t("backToTheStart"), t("openTheDemo")],
      note: null,
    },
    broken: {
      scene: "broken",
      code: t("somethingHasFailed"),
      title: t("thisPageCouldNotBe"),
      text: t("tryAgainInAMoment"),
      actions: [t("retry"), t("goToHome")],
      note: t("reference850929351"),
    },
    access: {
      scene: "access",
      code: t("noAccess"),
      title: t("youHaveNoAccessTo"),
      text: t("youAreAViewerYou"),
      actions: [t("seeTheTeam"), t("backToTheProject")],
      note: null,
    },
  }) as const;

export function Errors() {
  const t = useSay();
  const [at, setAt] = useState<keyof ReturnType<typeof errorsOf>>("missing");
  const { scene, code, title, text, actions, note } = errorsOf(t)[at];
  return (
    <Doc id="errors">
      <Segmented
        aria-label={t("error")}
        value={at}
        onValueChange={(value) => {
          if (value === "missing" || value === "broken" || value === "access") setAt(value);
        }}
      >
        <SegmentedItem value="missing">404</SegmentedItem>
        <SegmentedItem value="broken">{t("failure")}</SegmentedItem>
        <SegmentedItem value="access">{t("noAccess")}</SegmentedItem>
      </Segmented>
      <StatePanel
        size="large"
        level={3}
        scene={scene}
        code={code}
        title={title}
        text={text}
        note={note ?? "\u00a0"}
        actions={
          <>
            <Button>{actions[0]}</Button>
            <Button variant="outline">{actions[1]}</Button>
          </>
        }
      />
    </Doc>
  );
}

const emptiesOf = (t: Say): readonly (readonly [SceneName, string, string, string | null])[] => [
  ["projects", t("noProjectsYet"), t("createTheFirstOneTo"), t("newProject")],
  ["people", t("noPeopleYet"), t("addThemByHandOr"), t("addPerson")],
  ["team", t("theTeamIsEmpty"), t("dragSomeoneFromTheBench"), t("startFromAnExample")],
  ["scenarios", t("noScenariosYet"), t("createOneToSeeCost"), t("newScenario")],
  ["search", t("noPersonMatches"), t("tryAnotherNameOrClear"), t("clearFilters")],
  ["done", t("nothingToDecide"), t("everyProjectHasAChosen"), null],
];

export function Empties() {
  const t = useSay();
  return (
    <Doc id="empty">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {emptiesOf(t).map(([scene, title, text, action]) => (
          <StatePanel
            key={title}
            level={3}
            className="h-full"
            scene={scene}
            title={title}
            text={text}
            actions={
              action ? (
                <Button size="sm" variant="outline">
                  {action}
                </Button>
              ) : undefined
            }
          />
        ))}
      </div>
    </Doc>
  );
}

/** A shape on its way. It breathes softly, and is still for who asks for less motion. */
const Ghost = ({ className }: { className?: string }) => (
  <span
    className={cn(
      "block animate-pulse rounded-full bg-muted motion-reduce:animate-none",
      className,
    )}
  />
);

const GhostRow = () => (
  <div className="flex items-center gap-4 px-4 py-3">
    <Ghost className="size-4 rounded-sm" />
    <div className="flex flex-1 flex-col gap-2">
      <Ghost className="h-2.5 w-40 max-w-full" />
      <Ghost className="h-2 w-24" />
    </div>
    <Ghost className="h-5 w-16 rounded-sm" />
    <Ghost className="h-2.5 w-20 max-sm:hidden" />
  </div>
);

export function Loading() {
  const t = useSay();
  return (
    <Doc id="loading">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" aria-hidden>
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="flex h-14 items-center justify-between border-b px-4">
            <p className="font-heading text-heading font-semibold">{t("projects")}</p>
            <Ghost className="h-7 w-28 rounded-md" />
          </div>
          <div className="divide-y">
            <GhostRow />
            <GhostRow />
            <GhostRow />
          </div>
        </div>
        <div className="flex flex-col overflow-hidden rounded-xl border bg-card">
          <div className="flex h-14 items-center border-b px-4">
            <p className="font-heading text-heading font-semibold">{t("netMargin")}</p>
          </div>
          <div className="flex flex-1 flex-col justify-between gap-6 p-4">
            <div className="flex flex-col gap-3">
              <Ghost className="h-6 w-48 max-w-full rounded-md" />
              <Ghost className="h-5 w-24 rounded-sm" />
            </div>
            <Ghost className="h-2 w-full" />
          </div>
        </div>
      </div>
    </Doc>
  );
}

const linksOf = (t: Say) =>
  [
    ["off", WifiOffIcon, t("noConnection"), t("nothingCanBeSavedUntil")],
    ["on", WifiIcon, t("connectionRecovered"), t("savingYourChanges")],
  ] as const;

export function Connection() {
  const t = useSay();
  return (
    <Doc id="connection">
      <div className="grid gap-4 md:grid-cols-2">
        {linksOf(t).map(([state, Icon, title, detail]) => (
          <div key={state} className="overflow-hidden rounded-xl border bg-card">
            <div className="flex min-h-12 items-center gap-3 border-b px-4 py-2 text-body">
              <span
                aria-hidden
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full",
                  state === "off"
                    ? "tint-warn text-status-warn-text"
                    : "tint-ok text-status-ok-text",
                )}
              >
                <Icon className="size-4" />
              </span>
              <p className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{title}</span>
                <span className="text-small text-muted-foreground">{detail}</span>
              </p>
              {state === "off" && (
                <Button size="sm" variant="outline">
                  {t("retry")}
                </Button>
              )}
            </div>
            <div
              aria-hidden
              className={cn(
                "flex h-28 flex-col gap-3 bg-subtle p-4",
                state === "off" && "opacity-50",
              )}
            >
              <span className="block h-2.5 w-40 rounded-full bg-border" />
              <span className="block h-2 w-64 max-w-full rounded-full bg-border" />
              <span className="block h-2 w-52 max-w-full rounded-full bg-border" />
            </div>
          </div>
        ))}
      </div>
    </Doc>
  );
}
