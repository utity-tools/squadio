"use client";

import { PageError } from "@/components/shell/page-error";

// What no nearer `error.tsx` catches: the landing, the sign-in page, the design system, and the
// app's frame itself, whose layout is above its pages' error page. It stands alone, in the page's
// language, with the start page as its way out, which needs no account.
export default function LocaleError({ error, retry }: { error: unknown; retry: () => void }) {
  return <PageError error={error} retry={retry} exit="start" standalone />;
}
