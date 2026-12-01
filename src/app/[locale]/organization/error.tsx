"use client";

import { AppShell } from "@/components/shell/app-shell";
import { PageError } from "@/components/shell/page-error";

// The organization or its members, when they cannot be read, keep the app's frame, offer to try
// again and Inicio.
export default function OrganizationError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <AppShell scope="app">
      <PageError error={error} retry={retry} exit="home" />
    </AppShell>
  );
}
