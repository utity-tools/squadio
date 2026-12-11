"use client";

import { useRef, useState, useTransition } from "react";

import { answered } from "@/lib/actions/answered";

/** Why a request was refused, and how many times in a row: a live region tells each one. */
type Refused<Reason> = { reason: Reason; attempt: number };

/**
 * A decision's request: «Elegir», «Guardar revisión», «Duplicar», «Proponer alternativa». One at a
 * time, busy until its answer is settled. A request that never answers gives `failed`'s answer;
 * one that redirects, such as an expired session, is thrown in a transition, where Next.js
 * handles it (`answered`), instead of being told as a failure.
 */
export function useActionRequest<Reason>() {
  const [sending, setSending] = useState(false);
  const [opening, startTransition] = useTransition();
  const [refusal, setRefusal] = useState<Refused<Reason> | null>(null);
  // Two clicks can land before the page draws `busy`.
  const inFlight = useRef(false);
  const busy = sending || opening;

  /**
   * Sends `request` and gives its answer to `settle`, at once, so a refusal is said without
   * waiting. When `settle` returns a move to another page, the request stays busy until the move
   * is done: the router keeps this page, with its state, for when one comes back.
   */
  const run = <Answer>(
    request: () => Promise<Answer>,
    failed: () => Answer,
    settle: (answer: Answer) => (() => void) | void,
  ) => {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setSending(true);
    void (async () => {
      let move: (() => void) | void;
      try {
        move = settle(await answered(request, failed)());
      } catch (error) {
        // A redirect for Next.js to follow, or a bug of `settle`'s: never left busy for good.
        inFlight.current = false;
        startTransition(async () => {
          setSending(false);
          throw error;
        });
        return;
      }
      inFlight.current = false;
      if (!move) return setSending(false);
      const go = move;
      startTransition(() => {
        setSending(false);
        go();
      });
    })();
  };

  return {
    busy,
    refusal,
    run,
    /** Tells a refusal, again when it repeats. */
    refuse: (reason: Reason) =>
      setRefusal((last) => ({ reason, attempt: (last?.attempt ?? 0) + 1 })),
    /** Forgets the refusal, as a dialog does when it closes. */
    forget: () => setRefusal(null),
  };
}
