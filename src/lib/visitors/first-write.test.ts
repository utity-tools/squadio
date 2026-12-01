// @vitest-environment node
import { getCookies } from "better-auth/cookies";
import { drizzle } from "drizzle-orm/node-postgres";
import { describe, expect, it } from "vitest";

import { authOptions } from "@/auth/options";

import { SESSION_COOKIES, firstWriteOf } from "./first-write";

// ADR 0011, "Abuse": what the firewall rule counts, read from the raw headers.

const ACTION = { "next-action": "40abc" };

describe("firstWriteOf", () => {
  it.each([
    ["no cookie", {}],
    ["other cookies only", { cookie: "theme=dark; NEXT_LOCALE=es" }],
  ])("is counted with %s", (_label, headers) => {
    expect(firstWriteOf(new Headers({ ...ACTION, ...headers }), false)).toBe("counted");
  });

  it.each([
    "squadio.session_token=forged",
    "__Secure-squadio.session_token=forged",
    "__Secure-squadio.session_token=",
    "a=1; __Secure-squadio.session_token=%; b=2",
    "__secure-SQUADIO.session_token=x",
    "squadio.session_token",
    "squadio_visitor=x; squadio.session_token=x",
  ])("is signed-out with a session cookie that leads to no session: %s", (cookie) => {
    expect(firstWriteOf(new Headers({ ...ACTION, cookie }), false)).toBe("signed-out");
  });

  it.each(["squadio_visitor=%", "squadio_visitor=", "squadio_visitor", "a=1;squadio_visitor=x"])(
    "is stale-visitor when the raw header names the visitor's cookie: %s",
    (cookie) => {
      expect(firstWriteOf(new Headers({ ...ACTION, cookie }), false)).toBe("stale-visitor");
    },
  );

  it("is signed-in with a valid session, whatever else it carries", () => {
    const cookie = "squadio.session_token=valid; squadio_visitor=x";
    expect(firstWriteOf(new Headers({ ...ACTION, cookie }), true)).toBe("signed-in");
    expect(firstWriteOf(new Headers(), true)).toBe("signed-in");
  });

  it("is uncounted without the Next-Action header, or with an empty one", () => {
    expect(firstWriteOf(new Headers(), false)).toBe("uncounted");
    expect(firstWriteOf(new Headers({ "next-action": "" }), false)).toBe("uncounted");
  });
});

describe("SESSION_COOKIES", () => {
  it.each([
    ["http://localhost:3000", "squadio.session_token"],
    ["https://squadio.example", "__Secure-squadio.session_token"],
  ])("has the name Better Auth uses at %s", (appUrl, name) => {
    const options = authOptions({
      db: drizzle.mock(),
      appUrl,
      env: {
        BETTER_AUTH_SECRET: "synthetic-secret-of-at-least-32-chars",
        OAUTH_PROXY_SECRET: "synthetic-proxy-secret-of-32-chars",
        GITHUB_CLIENT_ID: "synthetic",
        GITHUB_CLIENT_SECRET: "synthetic",
        GOOGLE_CLIENT_ID: "synthetic",
        GOOGLE_CLIENT_SECRET: "synthetic",
        SIGN_UP_ENABLED: false,
        AUTH_PRODUCTION_URL: undefined,
      },
    });
    expect(getCookies(options).sessionToken.name).toBe(name);
    expect(SESSION_COOKIES).toContain(name);
  });
});
