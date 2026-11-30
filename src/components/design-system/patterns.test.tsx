import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderSite } from "@/test/render-site";

import { FormPattern, List } from "./patterns";

describe("the form pattern", () => {
  it.each(["Abrir panel", "Abrir diálogo"])(
    "%s puts the focus in the first field",
    async (name) => {
      const user = userEvent.setup();
      await renderSite(<FormPattern />);

      await user.click(screen.getByRole("button", { name }));

      expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveFocus();
    },
  );
});

describe("the list pattern", () => {
  it("offers to clear the filters that leave nothing", async () => {
    const user = userEvent.setup();
    await renderSite(<List />, "en");

    await user.type(screen.getByRole("searchbox", { name: "Search projects" }), "zzz");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(screen.getByText("Customer portal")).toBeVisible();
  });
});
