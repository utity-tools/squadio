# 2026-12-01: the firewall's limit on first saves blocked signed-in accounts

- **Date:** 2026-12-01
- **Duration:** latent since sign-in shipped; about five minutes of denials observed, on a preview
- **Impact:** a signed-in account's eleventh action within ten minutes was denied with a 403, and
  forms without a catch lost their page. No data lost. The rule covers production
  too, but sign-up is off there, so nobody is known to be able to sign in and meet it; no denial
  was observed there.
- **Status:** closed

## Summary

The Vercel rule «First saves per IP» denies an IP's eleventh POST with a `Next-Action` header and
without the `squadio_visitor` cookie in ten minutes. It was written in October 2026, when every
such request was a visitor's first write. A signed-in account has no such cookie, so all its
actions counted.

## Timeline

Times in UTC, 2026-12-01, from Vercel's request logs (`wafAction`).

1. 10:19:51 to 10:24:44: the owner, testing the preview of
   [#179](https://github.com/utity-tools/squadio/pull/179) signed in, sends exactly ten actions,
   all allowed.
2. Until 10:29:40: twelve more are denied with a 403, on `/people`, `/projects/[id]` and
   `/organization`.
3. 10:31: actions are allowed again.
4. The same pull request makes forms say that a request failed instead of losing the page.

## Root cause

The rule takes the absence of one cookie as "a visitor's first write". Sign-in added a second kind
of request without that cookie, and nothing linked the rule to the requests it counts.

## Contributing factors

- **The rule lives only in the dashboard,** outside the repository, its reviews and its tests. Only
  the runbook's text was read during the investigation, not the published rule.
- **ADR 0011 said twice that the rule needed no change,** on 2026-10-29 and 2026-11-26, looking at
  visitors only.
- **E2E tests run without the firewall,** and no page sends ten actions in one test.
- **A denied action leaves no runtime log,** so the app looked silent.

## What went well

- The request logs named the rule's decision on each request.
- The obvious fix, exempting the session cookie, was stopped: the rule cannot tell a made-up
  cookie, which would have left only the daily limit of 200 copies.
- Reading every way past the limit found two more, open until this fix and reproduced in E2E
  against the app without it: a cookie Next cannot decode (`squadio_visitor=%`), and an action sent
  as a form, without the header. Neither was tried against the published rule, and no use of them
  is known.

## Fix

- The app makes a copy only for a request the rule counts, read from the raw headers
  ([ADR 0011](../adr/0011-saving-edits-and-the-visitor-copy.md#amendments), amended 2026-12-01).
- The rule then leaves out requests with the session cookie
  ([runbook](../operations/deploy.md#7-rate-limit-on-first-saves)).

## Follow-ups

- [x] The app's half, with unit, database and E2E tests.
- [x] Once it is in production, the rule's new condition (the owner), read back from the active
      configuration, and the runbook's three checks, all passed on 2026-12-01 (times in UTC). On
      the preview of [#181](https://github.com/utity-tools/squadio/pull/181), 14 signed-in saves
      between 12:34:04 and 12:34:28, all allowed. In production, 12:29, a forged session made no
      copy and its cookie was cleared; from 12:30 to 12:31, ten first saves allowed and the eleventh
      denied. The denial was missing from the first read of the request logs.

## Lessons

- A rule that tells requests apart by an absence breaks when a new kind of request shares it.
- What a firewall sees and what the app parses differ: decide on the raw headers.
