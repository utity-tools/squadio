"use client";

import { PageError } from "@/components/shell/page-error";

// An invitation that cannot be read stands alone, as its page does (P-06): it offers to try again
// and the start page, since the invited account may have no organization yet. The same for every
// id, so it never says whether the invitation exists.
export default function InvitationError({ error, retry }: { error: unknown; retry: () => void }) {
  return <PageError error={error} retry={retry} exit="start" standalone />;
}
