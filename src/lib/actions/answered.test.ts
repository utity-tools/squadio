import { notFound, redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";

import { answered } from "./answered";

type State = { error: "failed" | "blank" | null };
const FAILED: State = { error: "failed" };

describe("answered", () => {
  it("gives what the action answers", async () => {
    const action = vi.fn(async (previous: State) => previous);

    expect(await answered(action, () => FAILED)({ error: "blank" })).toEqual({ error: "blank" });
  });

  it("answers for an action that never did, with what it was sent", async () => {
    const action = vi
      .fn<(email: string) => Promise<{ email: string }>>()
      .mockRejectedValue(new Error("offline"));

    expect(await answered(action, (email) => ({ email }))("ada@squadio.example")).toEqual({
      email: "ada@squadio.example",
    });
  });

  it.each([
    ["redirects", () => redirect("/home")],
    ["finds nothing", () => notFound()],
  ])("lets Next.js handle an action that %s", async (_what, leave) => {
    const failed = vi.fn(() => FAILED);
    const action = async (): Promise<State> => leave();

    await expect(answered(action, failed)()).rejects.toThrow("NEXT_");
    expect(failed).not.toHaveBeenCalled();
  });

  it("says when the action leads to another page, and only then", async () => {
    const onLeave = vi.fn();
    const broken = async (): Promise<State> => Promise.reject(new Error("offline"));
    await answered(broken, () => FAILED, { onLeave })();
    expect(onLeave).not.toHaveBeenCalled();

    const leave = async (): Promise<State> => redirect("/projects/1");
    await expect(answered(leave, () => FAILED, { onLeave })()).rejects.toThrow("NEXT_REDIRECT");
    expect(onLeave).toHaveBeenCalledOnce();
  });
});
