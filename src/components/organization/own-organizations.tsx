"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { SettingsList, SettingsRow, SettingsSection } from "@/components/ui/settings";
import type { OwnOrganization } from "@/db/switch-organization";
import { answered } from "@/lib/actions/answered";

type OwnOrganizationsProps = {
  organizations: OwnOrganization[];
  activeId: string;
  /** Makes another of them the active one; the server checks the membership and reloads. */
  switchTo: (organizationId: string) => Promise<{ ok: boolean }>;
};

/**
 * The account's organizations on the organization page (ADR 0015): an account invited into
 * another has several, and picks the one it works in here as well as in the top bar's switcher.
 * Nothing for an account with one.
 */
export function OwnOrganizations({ organizations, activeId, switchTo }: OwnOrganizationsProps) {
  const t = useTranslations("Organization");
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  if (organizations.length < 2) return null;

  function choose(id: string) {
    if (pending) return;
    setFailed(false);
    startTransition(async () => {
      const result = await answered(switchTo, () => ({ ok: false }))(id);
      if (!result.ok) setFailed(true);
      // The button that had the focus goes away with the switch: the list's heading takes it.
      else heading.current?.focus();
    });
  }

  return (
    <SettingsSection
      title={t("organizationsHeading")}
      headingRef={heading}
      note={
        failed && (
          <p role="alert" className="text-small text-status-bad-text">
            {t("switchFailed")}
          </p>
        )
      }
    >
      <SettingsList>
        {organizations.map((organization) => (
          <SettingsRow
            key={organization.id}
            as="li"
            title={organization.name}
            description={organization.id === activeId ? t("activeOrganization") : undefined}
          >
            {organization.id !== activeId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="aria-disabled:opacity-50"
                aria-label={t("workInLabel", { name: organization.name })}
                aria-disabled={pending}
                onClick={() => choose(organization.id)}
              >
                {t("workIn")}
              </Button>
            )}
          </SettingsRow>
        ))}
      </SettingsList>
    </SettingsSection>
  );
}
