import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { redirect } from "next/navigation";
import { Component, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useActionRequest } from "./use-action-request";

type Answer = { ok: true } | { ok: false; reason: "failed" | "stale" };
const FAILED: Answer = { ok: false, reason: "failed" };

/** A request the test answers when it likes. */
function deferred() {
  let answer: (value: Answer) => void = () => {};
  const promise = new Promise<Answer>((resolve) => {
    answer = resolve;
  });
  return { promise, answer };
}

/** What an error boundary above the hook catches. */
const caught = vi.fn();

class Boundary extends Component<{ children: ReactNode }, { error: unknown }> {
  override state = { error: null };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  override componentDidCatch(error: unknown) {
    caught(error);
  }
  override render() {
    return this.state.error ? <p>left</p> : this.props.children;
  }
}

describe("useActionRequest", () => {
  beforeEach(() => caught.mockClear());

  it("is busy until the answer is settled, and gives it", async () => {
    const { result } = renderHook(() => useActionRequest<"failed" | "stale">());
    const request = deferred();
    const settle = vi.fn();

    act(() =>
      result.current.run(
        () => request.promise,
        () => FAILED,
        settle,
      ),
    );
    expect(result.current.busy).toBe(true);

    await act(async () => request.answer({ ok: true }));
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(settle).toHaveBeenCalledExactlyOnceWith({ ok: true });
  });

  it("moves to another page when the answer says so, busy until it is done", async () => {
    const { result } = renderHook(() => useActionRequest<"failed" | "stale">());
    const move = vi.fn();

    await act(async () =>
      result.current.run(
        async (): Promise<Answer> => ({ ok: true }),
        () => FAILED,
        () => move,
      ),
    );

    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(move).toHaveBeenCalledOnce();
  });

  it("sends once at a time", async () => {
    const { result } = renderHook(() => useActionRequest<"failed" | "stale">());
    const request = deferred();
    const send = vi.fn(() => request.promise);

    act(() => {
      result.current.run(
        send,
        () => FAILED,
        () => {},
      );
      result.current.run(
        send,
        () => FAILED,
        () => {},
      );
    });
    await act(async () => request.answer({ ok: true }));

    expect(send).toHaveBeenCalledOnce();
  });

  it("answers for a request that never did", async () => {
    const { result } = renderHook(() => useActionRequest<"failed" | "stale">());
    const settle = vi.fn();

    await act(async () =>
      result.current.run(
        () => Promise.reject(new Error("offline")),
        () => FAILED,
        settle,
      ),
    );

    await waitFor(() => expect(settle).toHaveBeenCalledExactlyOnceWith(FAILED));
  });

  it("counts each refusal, so the same one is told again", () => {
    const { result } = renderHook(() => useActionRequest<"failed" | "stale">());

    act(() => result.current.refuse("stale"));
    expect(result.current.refusal).toEqual({ reason: "stale", attempt: 1 });
    act(() => result.current.refuse("stale"));
    expect(result.current.refusal).toEqual({ reason: "stale", attempt: 2 });
    act(() => result.current.forget());
    expect(result.current.refusal).toBeNull();
  });

  it("hands an error of what follows the answer to the error boundary, not left busy", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useActionRequest<"failed" | "stale">(), {
      wrapper: Boundary,
    });

    await act(async () =>
      result.current.run(
        async (): Promise<Answer> => ({ ok: true }),
        () => FAILED,
        () => {
          throw new Error("settle broke");
        },
      ),
    );

    await waitFor(() =>
      expect(caught).toHaveBeenCalledWith(expect.objectContaining({ message: "settle broke" })),
    );
  });

  it("lets Next.js handle a request that redirects, instead of telling it failed", async () => {
    const failed = vi.fn(() => FAILED);
    const settle = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => {});

    function Sender() {
      const request = useActionRequest<"failed" | "stale">();
      return (
        <button
          type="button"
          onClick={() =>
            request.run(async (): Promise<Answer> => redirect("/sign-in"), failed, settle)
          }
        >
          Send
        </button>
      );
    }
    render(
      <Boundary>
        <Sender />
      </Boundary>,
    );

    await act(async () => screen.getByRole("button").click());

    await waitFor(() => expect(screen.getByText("left")).toBeInTheDocument());
    expect(caught.mock.calls[0]?.[0]).toMatchObject({
      digest: expect.stringContaining("NEXT_REDIRECT"),
    });
    expect(failed).not.toHaveBeenCalled();
    expect(settle).not.toHaveBeenCalled();
  });
});
