import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { LineTabs } from "./line-tabs";

const tabs = [
  { value: "result", name: "Result", content: <p>The result</p> },
  { value: "history", name: "History", count: 3, content: <p>The history</p> },
];

describe("LineTabs", () => {
  it("opens on its first tab, and the arrows move along them", async () => {
    const user = userEvent.setup();
    render(<LineTabs label="Card" tabs={tabs} />);
    expect(screen.getByRole("tablist", { name: "Card" })).toBeInTheDocument();
    expect(screen.getByText("The result")).toBeInTheDocument();

    await user.tab();
    await user.keyboard("{ArrowRight}");

    const history = screen.getByRole("tab", { name: "History 3" });
    expect(history).toHaveFocus();
    expect(history).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "History 3" })).toHaveTextContent("The history");
  });

  it("opens on the tab it is told to, and may be named by a heading", () => {
    render(
      <>
        <h2 id="needs">Needs you</h2>
        <LineTabs labelledBy="needs" defaultValue="history" tabs={tabs} />
      </>,
    );

    expect(screen.getByRole("tablist", { name: "Needs you" })).toBeInTheDocument();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("The history");
  });
});
