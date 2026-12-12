"use client";

import { PageError } from "@/components/shell/page-error";

// A page about the organization that cannot be read: the layout's frame stays around it, and it
// offers to try again and Inicio.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return <PageError error={error} retry={retry} exit="home" />;
}
