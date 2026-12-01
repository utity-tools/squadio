import { unstable_rethrow } from "next/navigation";

/**
 * A Server Action whose request may never answer: the network fails, or the firewall denies it.
 * Thrown inside a transition, that takes the whole page to its error boundary; here it becomes
 * `failed`'s answer, which the form tells in its place. What Next.js throws to navigate is let
 * through: an action that redirects rejects too, and `onLeave` hears of it first.
 */
export function answered<Sent extends unknown[], Answer>(
  action: (...sent: Sent) => Promise<Answer>,
  failed: (...sent: Sent) => Answer,
  { onLeave }: { onLeave?: () => void } = {},
) {
  return async (...sent: Sent): Promise<Answer> => {
    try {
      return await action(...sent);
    } catch (error) {
      try {
        unstable_rethrow(error);
      } catch (navigation) {
        onLeave?.();
        throw navigation;
      }
      return failed(...sent);
    }
  };
}
