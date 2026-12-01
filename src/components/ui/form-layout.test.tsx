import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { Button } from "./button";
import { Dialog, DialogTrigger } from "./dialog";
import {
  FormDialog,
  FormDialogContent,
  FormPanel,
  FormSheet,
  FormSheetContent,
} from "./form-layout";
import { Sheet, SheetTrigger } from "./sheet";

// The form's anatomy (/design-system, P-04), the same in a side panel and in a dialog.

const fields = (
  <>
    <input type="hidden" name="id" value="7" />
    <input disabled aria-label="Code" />
    <label>
      Name <input name="name" />
    </label>
  </>
);
const footer = (
  <>
    <Button type="button" variant="outline">
      Cancel
    </Button>
    <Button type="submit">Save</Button>
  </>
);

describe.each([
  { kind: "panel", Root: Sheet, Trigger: SheetTrigger, Form: FormSheet },
  { kind: "dialog", Root: Dialog, Trigger: DialogTrigger, Form: FormDialog },
])("a form in a $kind", ({ Root, Trigger, Form }) => {
  const renderForm = (props: { description?: string; onSubmit?: () => void } = {}) =>
    renderWithIntl(
      <Root>
        <Trigger>Open</Trigger>
        <Form title="New person" closeLabel="Close" footer={footer} {...props}>
          {fields}
        </Form>
      </Root>,
    );
  const open = () => userEvent.click(screen.getByRole("button", { name: "Open" }));

  it("puts the focus in the first field that can be filled in", async () => {
    renderForm();
    await open();

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
  });

  it("is named by its title and described by what it does", async () => {
    renderForm({ description: "Only what a team needs." });
    await open();

    expect(screen.getByRole("dialog", { name: "New person" })).toHaveAccessibleDescription(
      "Only what a team needs.",
    );
    await expectNoAxeViolations();
  });

  it("needs no description", async () => {
    const warn = vi.spyOn(console, "warn");
    renderForm();
    await open();

    expect(screen.getByRole("dialog")).not.toHaveAttribute("aria-describedby");
    expect(warn).not.toHaveBeenCalled();
  });

  it("is sent by its footer's button and by Enter, without leaving the page", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderForm({ onSubmit });
    await open();

    await user.keyboard("Ada{Enter}");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));

    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit.mock.calls[0]![0].defaultPrevented).toBe(true);
  });
});

describe.each([
  { kind: "panel", Root: Sheet, Trigger: SheetTrigger, Content: FormSheetContent },
  { kind: "dialog", Root: Dialog, Trigger: DialogTrigger, Content: FormDialogContent },
])("a $kind that holds a form with its own state", ({ Root, Trigger, Content }) => {
  it("lets its form choose where the focus goes", async () => {
    renderWithIntl(
      <Root>
        <Trigger>Open</Trigger>
        <Content
          closeLabel="Close"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <FormPanel title="New person" footer={footer}>
            {fields}
          </FormPanel>
        </Content>
      </Root>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));

    expect(screen.getByRole("textbox", { name: "Name" })).not.toHaveFocus();
  });
});
