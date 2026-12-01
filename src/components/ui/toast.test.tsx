import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./dialog";
import { type Said, TOAST_MS, ToastProvider, useToast } from "./toast";

// What has just happened, at the window's bottom end (/design-system, C-08).

function Buttons({ said }: { said: readonly Said[] }) {
  const say = useToast();
  return said.map((what) => (
    <button key={what.text} onClick={() => say(what)}>
      Say {what.text}
    </button>
  ));
}

const Page = (props: { said: readonly Said[] }) => (
  <ToastProvider>
    <Buttons {...props} />
  </ToastProvider>
);

const done: Said = { tone: "done", text: "Saved." };
const failed: Said = { tone: "failed", text: "It could not be saved." };
const sayIt = (what: Said) =>
  fireEvent.click(screen.getByRole("button", { name: `Say ${what.text}` }));
const wait = (ms = TOAST_MS) => act(() => void vi.advanceTimersByTime(ms));
const close = () => screen.getByRole("button", { name: "Cerrar aviso" });
const region = (text: string) => screen.getByText(text).closest("[aria-live]");

afterEach(() => {
  vi.useRealTimers();
});

describe("a toast", () => {
  it("is announced from a region that was there before it, and takes no focus", async () => {
    const user = userEvent.setup();
    renderWithIntl(<Page said={[done, failed]} />);
    const [polite, assertive] = document.querySelectorAll("[aria-live]");
    const button = screen.getByRole("button", { name: "Say Saved." });

    await user.click(button);
    expect(region("Saved.")).toBe(polite);
    expect(button).toHaveFocus();
    await expectNoAxeViolations();

    await user.click(screen.getByRole("button", { name: /could not/ }));
    expect(region("It could not be saved.")).toBe(assertive);
    expect(screen.queryByText("Saved.")).toBeNull();
  });

  it("leaves on its own", () => {
    vi.useFakeTimers();
    renderWithIntl(<Page said={[done]} />);
    sayIt(done);

    wait(TOAST_MS - 1);
    expect(screen.getByText("Saved.")).toBeInTheDocument();
    wait(1);
    expect(screen.queryByText("Saved.")).toBeNull();
  });

  it("waits under the mouse and under the focus, until both have left", () => {
    vi.useFakeTimers();
    renderWithIntl(<Page said={[done]} />);
    sayIt(done);

    fireEvent.mouseEnter(region("Saved.")!.firstElementChild!);
    act(() => close().focus());
    fireEvent.mouseLeave(region("Saved.")!.firstElementChild!);
    wait();
    expect(screen.getByText("Saved.")).toBeInTheDocument();

    act(() => close().blur());
    wait();
    expect(screen.queryByText("Saved.")).toBeNull();
  });

  it("starts its time again when the next one says the same", () => {
    vi.useFakeTimers();
    renderWithIntl(<Page said={[done]} />);
    sayIt(done);
    wait(TOAST_MS - 1);
    sayIt(done);
    wait(TOAST_MS - 1);

    expect(screen.getAllByText("Saved.")).toHaveLength(1);
  });

  it("stays when it tells a failure, until it is closed", () => {
    vi.useFakeTimers();
    renderWithIntl(<Page said={[failed]} />);
    sayIt(failed);
    wait(TOAST_MS * 2);
    expect(screen.getByText(failed.text)).toBeInTheDocument();

    fireEvent.click(close());
    expect(screen.queryByText(failed.text)).toBeNull();
  });

  it("gives the focus back to where it was when it is closed", async () => {
    const user = userEvent.setup();
    renderWithIntl(<Page said={[done]} />);
    const button = screen.getByRole("button", { name: "Say Saved." });
    await user.click(button);

    await user.tab();
    expect(close()).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(button).toHaveFocus();
  });

  it("is read even under an open dialog, which hides the rest of the page", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ToastProvider>
        <p>The page</p>
        <Dialog>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Person</DialogTitle>
            <Buttons said={[done]} />
          </DialogContent>
        </Dialog>
      </ToastProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getByRole("button", { name: "Say Saved." }));

    expect(screen.getByText("The page").closest("[aria-hidden=true]")).not.toBeNull();
    expect(region("Saved.")!.closest("[aria-hidden=true]")).toBeNull();
  });

  it("closes as it does what it offers", async () => {
    const user = userEvent.setup();
    const act = vi.fn();
    const undoable: Said = { ...done, action: { label: "Undo", act } };
    renderWithIntl(<Page said={[undoable]} />, { locale: "en" });
    await user.click(screen.getByRole("button", { name: "Say Saved." }));

    await user.click(screen.getByRole("button", { name: "Undo" }));

    expect(act).toHaveBeenCalledOnce();
    expect(screen.queryByText("Saved.")).toBeNull();
  });
});
