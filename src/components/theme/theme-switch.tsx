"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { Segmented, SegmentedItem } from "@/components/ui/segmented";

import {
  THEME_CHANGE_EVENT,
  type ThemePreference,
  isThemePreference,
  readThemePreference,
  themePreferences,
  writeThemePreference,
} from "./theme";

export const themeIcons = { system: MonitorIcon, light: SunIcon, dark: MoonIcon } satisfies Record<
  ThemePreference,
  unknown
>;

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, onChange);
}

/**
 * The preference. The server cannot read the cookie without making every page dynamic: it renders
 * "system" and the stored preference shows once hydrated. The page itself never flashes.
 */
export function useThemePreference() {
  return useSyncExternalStore(
    subscribe,
    () => readThemePreference(document.cookie),
    () => "system" as const,
  );
}

/**
 * System, light or dark: a segmented radio group, one tab stop. As the APG radio group says, the
 * arrow keys move to the next option and choose it.
 */
export function ThemeSwitch({ className }: { className?: string }) {
  const t = useTranslations("Theme");
  const preference = useThemePreference();

  return (
    <Segmented
      aria-label={t("label")}
      className={className}
      // Both arrow pairs move: the folded sidebar stacks the options.
      orientation={undefined}
      value={preference}
      onValueChange={(value) => {
        if (isThemePreference(value)) writeThemePreference(value);
      }}
    >
      {themePreferences.map((option) => {
        const Icon = themeIcons[option];
        return (
          <SegmentedItem
            key={option}
            value={option}
            aria-label={t(option)}
            title={t(option)}
            // Focus chooses, however quick the key: Radix only does it while an arrow is held down.
            // A theme is always chosen, so unlike the view switch there is no unknown state to skip.
            onFocus={() => {
              if (option !== preference) writeThemePreference(option);
            }}
          >
            <Icon aria-hidden />
          </SegmentedItem>
        );
      })}
    </Segmented>
  );
}

/** The theme switch at the sidebar's foot: folded, it stacks to fit the rail. */
export function SidebarTheme() {
  return <ThemeSwitch className="sidebar-folded:flex-col sidebar-folded:[&_[role=radio]]:px-1.5" />;
}
