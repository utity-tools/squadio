import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Logo } from "./logo";

// The final mark (ADR 0014, amended 2026-12-09): the soft S-arrow in --brand, each drawing hinted
// to the pixel grid it is shown on (16, 24 or 48 px and up), and the word in Plus Jakarta Sans 800 at -0.04em. The logo is decoration: the link around it names it.

describe("Logo", () => {
  it("draws the soft S-arrow in --brand, hidden from assistive technology", () => {
    const { container } = render(<Logo />);

    const mark = container.querySelector("svg");
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).toHaveAttribute("viewBox", "0 0 24 24");
    const paths = [...container.querySelectorAll("path")];
    expect(paths).toHaveLength(1);
    expect(paths[0]).toHaveAttribute("fill", "var(--brand)");
  });

  it("draws the mark hinted for its size", () => {
    const small = render(<Logo size={16} />).container.querySelector("svg");
    const large = render(<Logo size="large" />).container.querySelector("svg");

    expect(small).toHaveAttribute("viewBox", "0 0 16 16");
    expect(small).toHaveClass("size-4");
    expect(large).toHaveAttribute("viewBox", "0 0 96 96");
    expect(large).toHaveClass("size-12");
  });

  it("sets the word in the heading face, weight 800, letter-spacing -0.04em", () => {
    const { getByText } = render(<Logo />);

    const word = getByText("squadio");
    expect(word).toHaveAttribute("aria-hidden", "true");
    expect(word).toHaveClass("font-heading", "font-extrabold", "tracking-[-0.04em]");
  });

  it("can show the mark alone, for the scenario editor's narrow corner", () => {
    const { container, queryByText } = render(<Logo wordmark={false} />);

    expect(container.querySelector("svg")).toBeInTheDocument();
    expect(queryByText("squadio")).not.toBeInTheDocument();
  });

  it("can keep the word for screens from sm, as the phone's top bar does", () => {
    const { getByText } = render(<Logo wordmark="from-sm" />);

    expect(getByText("squadio")).toHaveClass("max-sm:hidden");
  });
});
