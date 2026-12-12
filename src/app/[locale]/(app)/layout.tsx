import { Suspense } from "react";

import { CurrentAccount } from "@/components/account/current-account";
import { AppShell } from "@/components/shell/app-shell";
import { CurrentOrganization } from "@/components/shell/current-organization";
import { FrameCorner } from "@/components/shell/frame-corner";
import { OrganizationLink } from "@/components/shell/organization-link";

/**
 * The frame of the pages about the organization (Inicio, Proyectos, Personas, the import, the
 * organization): it stays put from one to another, and while one loads or fails. What it says of the
 * request is read inside Suspense, so the pages prerender. A page not found is outside it: the
 * locale's `not-found.tsx` is above.
 */
export default function AppLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <AppShell
      scope="app"
      organization={
        <FrameCorner>
          <Suspense>
            <CurrentOrganization />
          </Suspense>
        </FrameCorner>
      }
      account={
        <FrameCorner theme>
          <Suspense>
            <CurrentAccount />
          </Suspense>
        </FrameCorner>
      }
      sections={
        <FrameCorner>
          <Suspense>
            <OrganizationLink />
          </Suspense>
        </FrameCorner>
      }
    >
      {children}
    </AppShell>
  );
}
