"use client";

import { AppShell } from "@/components/shell/app-shell";
import { PageError } from "@/components/shell/page-error";

// People that cannot be read keep the app's frame, offer to try again and Inicio.
export default function PeopleError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <AppShell scope="app" current="people">
      <PageError error={error} retry={retry} exit="home" />
    </AppShell>
  );
}
