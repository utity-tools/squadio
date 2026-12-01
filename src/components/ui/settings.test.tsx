import { render, screen, within } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

import { SettingsList, SettingsRow, SettingsSection } from "./settings";

describe("settings", () => {
  it("names the section by its heading, which can take the focus", async () => {
    const heading = createRef<HTMLHeadingElement>();
    render(
      <SettingsSection title="Organization" headingRef={heading}>
        <SettingsRow title="Members" description="Who works here">
          <button type="button">See</button>
        </SettingsRow>
      </SettingsSection>,
    );

    const section = screen.getByRole("region", { name: "Organization" });
    expect(within(section).getByRole("heading", { level: 2 })).toBe(heading.current);
    expect(section).toHaveTextContent("Who works here");
    heading.current?.focus();
    expect(heading.current).toHaveFocus();
    await expectNoAxeViolations();
  });

  it("takes the heading levels of its place, and a row can be one too", () => {
    render(
      <SettingsSection title="Workspaces" level={3}>
        <SettingsRow title="South Studio" level={4} />
      </SettingsSection>,
    );

    expect(screen.getByRole("heading", { level: 3, name: "Workspaces" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 4, name: "South Studio" })).toBeVisible();
  });

  it("lists rows of the same kind, and says what belongs to a row under it", async () => {
    render(
      <SettingsSection title="People" note={<p role="alert">It failed</p>}>
        <SettingsList>
          <SettingsRow as="li" title="Ada" below={<p>Its own error</p>} />
          <SettingsRow as="li" title="Grace" />
        </SettingsList>
      </SettingsSection>,
    );

    const rows = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("AdaIts own error");
    // What went wrong with the whole section is read before its box.
    expect(within(screen.getByRole("list")).queryByRole("alert")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("It failed");
    await expectNoAxeViolations();
  });

  it("draws a danger zone's box and title in red", () => {
    render(
      <SettingsSection title="Delete" danger>
        <SettingsRow title="Account" />
      </SettingsSection>,
    );

    expect(screen.getByRole("heading", { name: "Delete" })).toHaveClass("text-status-bad-text");
    expect(document.querySelector("[data-slot=settings-box]")).toHaveClass("border-status-bad/50");
  });
});
