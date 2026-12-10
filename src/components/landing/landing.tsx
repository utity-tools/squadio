import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { landingScenes } from "@/lib/landing/scenes";

import { LandingChangelog } from "./landing-changelog";
import { LandingClose } from "./landing-close";
import { LandingFeature } from "./landing-feature";
import { LandingFigures } from "./landing-figures";
import { LandingFooter } from "./landing-footer";
import { LandingHeader } from "./landing-header";
import { LandingHero } from "./landing-hero";
import { LandingPlate } from "./landing-plate";
import { LandingPrinciples } from "./landing-principles";
import { LandingStack } from "./landing-stack";
import { LandingStatement } from "./landing-statement";
import { Key } from "./spark";

// The demo's Plan A and the changes the scenes make, costed once, when the module loads.
const scenes = landingScenes();

/**
 * The public landing at `/` (ADR 0018, direction C), outside the app's frame; the app's Inicio is
 * at `/home`. Always dark: it sets the dark theme on its own root, whatever the preference, and
 * sets its text and headings in Inter, which its page loads.
 */
export function Landing() {
  const t = useTranslations("Landing");
  const key = (chunks: ReactNode) => <Key>{chunks}</Key>;
  // Each feature's heading, lead and four features, in the page's order.
  const features = {
    team: {
      title: t("team.title"),
      lead: t.rich("team.lead", { key }),
      items: [
        t("team.items.bench"),
        t("team.items.open"),
        t("team.items.hours"),
        t("team.items.undo"),
      ],
    },
    scenarios: {
      title: t("scenarios.title"),
      lead: t.rich("scenarios.lead", { key }),
      items: [
        t("scenarios.items.three"),
        t("scenarios.items.revisions"),
        t("scenarios.items.link"),
        t("scenarios.items.alternatives"),
      ],
    },
    dates: {
      title: t("dates.title"),
      lead: t.rich("dates.lead", { key }),
      items: [
        t("dates.items.dates"),
        t("dates.items.load"),
        t("dates.items.overAllocation"),
        t("dates.items.recurring"),
      ],
    },
    access: {
      title: t("access.title"),
      lead: t.rich("access.lead", { key }),
      items: [
        t("access.items.salaries"),
        t("access.items.database"),
        t("access.items.isolated"),
        t("access.items.pending"),
      ],
    },
  };

  return (
    <div
      data-landing
      data-theme="dark"
      className="flex min-h-dvh flex-1 flex-col bg-stage font-landing tracking-[-0.011em] text-stage-ink antialiased [&_:is(h1,h2,h3)]:font-landing"
    >
      <LandingHeader />
      <main className="flex-1">
        <LandingHero scenes={scenes} />
        <LandingStack />
        <LandingStatement />
        <LandingFigures />
        <LandingFeature id="equipo" {...features.team}>
          <LandingPlate name="squad" project={scenes.project.name} />
        </LandingFeature>
        <LandingFeature id="escenarios" {...features.scenarios}>
          <LandingPlate name="compare" project={scenes.project.name} />
        </LandingFeature>
        <LandingFeature id="plazos" {...features.dates}>
          <LandingPlate name="dates" project={scenes.project.name} />
        </LandingFeature>
        <LandingFeature id="permisos" {...features.access}>
          <LandingPlate name="share" project={scenes.project.name} />
        </LandingFeature>
        <LandingChangelog />
        <LandingPrinciples />
        <LandingClose />
      </main>
      <LandingFooter />
    </div>
  );
}
