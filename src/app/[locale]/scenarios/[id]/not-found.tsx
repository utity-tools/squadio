import { Suspense } from "react";

import { SignInWhenSignedOut } from "@/components/account/sign-in-when-signed-out";
import { NotFoundView } from "@/components/shell/not-found-view";

// A scenario of an organization is not found for anyone outside it, a member whose session ended
// included: signed out, the page offers to sign in while sign-up is open (ADR 0012, amended
// 2026-12-01).
// The same for every id, so it never says whether the scenario exists. The page reads the session
// already; the app's page not found stays static.
export default function ScenarioNotFound() {
  return (
    <NotFoundView>
      <Suspense>
        <SignInWhenSignedOut />
      </Suspense>
    </NotFoundView>
  );
}
