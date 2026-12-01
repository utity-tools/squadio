"use client";

import { AppShell } from "@/components/shell/app-shell";
import { PageError } from "@/components/shell/page-error";

// A revision that cannot be read: never a partial result. The frame stays; the way out is the start
// page, which the demo's visitors can also open.
export default function RevisionError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <AppShell scope="editor" current="inside-projects">
      <PageError error={error} retry={retry} exit="start" />
    </AppShell>
  );
}
