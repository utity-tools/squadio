import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderSite } from "@/test/render-site";

import { Toasts } from "./components";
import { TOAST_MS, Toast } from "./upcoming";

afterEach(() => {
  vi.useRealTimers();
});

describe("a result notice", () => {
  it("leaves on its own, but waits under the focus", async () => {
    const onClose = vi.fn();
    vi.useFakeTimers();
    await renderSite(<Toast said={{ text: "Guardada.", tone: "done" }} onClose={onClose} />);

    act(() => screen.getByRole("button", { name: "Cerrar" }).focus());
    act(() => void vi.advanceTimersByTime(TOAST_MS));
    expect(onClose).not.toHaveBeenCalled();

    act(() => screen.getByRole("button", { name: "Cerrar" }).blur());
    act(() => void vi.advanceTimersByTime(TOAST_MS));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("stays when it tells a failure", async () => {
    const onClose = vi.fn();
    vi.useFakeTimers();
    await renderSite(<Toast said={{ text: "No.", tone: "failed" }} onClose={onClose} />);

    act(() => void vi.advanceTimersByTime(TOAST_MS * 2));

    expect(screen.getByRole("alert")).toHaveTextContent("No.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("is replaced by the next one, and closed", async () => {
    const user = userEvent.setup();
    await renderSite(<Toasts />);

    await user.click(screen.getByRole("button", { name: "Guardar revisión" }));
    await user.click(screen.getByRole("button", { name: "Con fallo" }));

    expect(screen.queryByRole("status")).toBeNull();
    await user.click(within(screen.getByRole("alert")).getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
