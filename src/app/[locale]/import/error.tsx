"use client";

import { AppShell } from "@/components/shell/app-shell";
import { PageError } from "@/components/shell/page-error";

// An import that cannot open keeps the app's frame, offers to try again and Inicio.
export default function ImportError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <AppShell scope="app">
      <PageError error={error} retry={retry} exit="home" />
    </AppShell>
  );
}
