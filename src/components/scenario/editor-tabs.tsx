"use client";

import { useTranslations } from "next-intl";
import { Tabs } from "radix-ui";
import {
  type ReactNode,
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { useWideEditor } from "@/components/team-views/editor-width";
import { type LineTab, LineTabPanels, LineTabs } from "@/components/ui/line-tabs";

const RESULT = "result";
const TEAM = "team";

/** Whether a card is in the editor, which holds the team beside or under it. */
const InEditor = createContext(false);

/**
 * The card and the team, the page's main (ADR 0019). The team is drawn once: narrow it is a tab of
 * the card, shown in the place of its other panels, which it follows; wide it stands beside the
 * card, always shown, and the card shows its own tabs only.
 */
export function EditorTabs({ className, children }: { className?: string; children: ReactNode }) {
  const wide = useWideEditor();
  const [tab, setTab] = useState(RESULT);
  // The choice is kept while the team stands beside the card, for when the editor narrows again.
  const shown = wide && tab === TEAM ? RESULT : tab;
  const main = useRef<HTMLElement>(null);
  const focused = useRef<Element>(null);

  // The team's tab goes when the team moves beside the card: its focus goes to the tab shown. By
  // now the browser may have dropped it, so the last one is remembered.
  useLayoutEffect(() => {
    const now = document.activeElement;
    const lost = now === document.body || now === focused.current;
    if (!wide || !lost || !focused.current?.matches('[role="tab"][data-state="inactive"]')) return;
    main.current
      ?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
      ?.focus({ preventScroll: true });
  }, [wide]);

  return (
    <InEditor value={true}>
      <Tabs.Root value={shown} onValueChange={setTab} asChild>
        <main
          ref={main}
          data-tab={shown}
          className={className}
          onFocus={(event) => {
            focused.current = event.target;
          }}
        >
          {children}
        </main>
      </Tabs.Root>
    </InEditor>
  );
}

/**
 * The card's tabs, the result first, with the team's second while it is one of them. A card outside
 * the editor, as the design system's, has no team to show: only its own.
 */
export function EditorTabPanels({ label, tabs }: { label: string; tabs: readonly LineTab[] }) {
  const t = useTranslations("ScenarioPage");
  const inEditor = useContext(InEditor);
  if (!inEditor) return <LineTabs label={label} tabs={tabs} />;

  const [result, ...others] = tabs;
  const team: LineTab = { value: TEAM, name: t("team"), className: "@3xl/editor:hidden" };
  return <LineTabPanels label={label} tabs={result ? [result, team, ...others] : [team]} />;
}

/** The team's region, which is its tab's panel while the editor is narrow. */
export function TeamPanel({ className, children }: { className?: string; children: ReactNode }) {
  const t = useTranslations("ScenarioPage");
  const beside = useWideEditor() !== false;
  return (
    <Tabs.Content
      value={TEAM}
      forceMount
      asChild
      // What it holds takes the focus itself.
      tabIndex={undefined}
      {...(beside && { role: undefined, "aria-labelledby": undefined, "aria-label": t("team") })}
      className={className}
    >
      <section>{children}</section>
    </Tabs.Content>
  );
}
