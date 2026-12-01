"use client";

import { AppShell } from "@/components/shell/app-shell";
import { PageError } from "@/components/shell/page-error";

// An invitation that cannot be read keeps the app's frame, offers to try again and the start page:
// the invited account may have no organization yet. The same for every id, so it never says whether
// the invitation exists.
export default function InvitationError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <AppShell scope="app">
      <PageError error={error} retry={retry} exit="start" />
    </AppShell>
  );
}
