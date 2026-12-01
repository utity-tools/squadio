import { VISITOR_COOKIE } from "./token";

// ADR 0011, "Abuse": a copy is only made by a request the firewall counts. The rule sees the raw
// request, so this reads the raw headers too, never a parsed cookie: Next's parser drops a cookie
// whose value does not decode (`squadio_visitor=%`), which the rule may still take as there.

/**
 * The names Better Auth's session cookie takes (src/auth/options.ts): the second over HTTPS, so
 * in production and the previews. first-write.test.ts checks them against Better Auth.
 */
export const SESSION_COOKIES = ["squadio.session_token", "__Secure-squadio.session_token"] as const;

/**
 * What a write is, when it finds no copy and would make one. `counted`: the rule counts it, so it
 * may. `signed-in`: a signed-in account's, which makes none. `signed-out`: it names a session
 * cookie that leads to no session. `stale-visitor`: it names the visitor's cookie. `uncounted`:
 * it has no `Next-Action` header, as an action sent as a form, which the rule does not see.
 */
export type FirstWrite = "counted" | "signed-in" | "signed-out" | "stale-visitor" | "uncounted";

/**
 * Reads what a write is from the request's headers and whether it has a valid session. A name
 * anywhere in the cookie header counts, whatever its case or value: refusing too much is safe.
 */
export function firstWriteOf(headers: Pick<Headers, "get">, signedIn: boolean): FirstWrite {
  if (signedIn) return "signed-in";
  const cookies = (headers.get("cookie") ?? "").toLowerCase();
  // The secure name holds the plain one.
  if (cookies.includes(SESSION_COOKIES[0])) return "signed-out";
  if (cookies.includes(VISITOR_COOKIE)) return "stale-visitor";
  return headers.get("next-action") ? "counted" : "uncounted";
}
