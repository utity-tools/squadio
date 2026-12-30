import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderSite } from "@/test/render-site";

import { Doc } from "./doc";
import { Words } from "./foundations";

describe("a section", () => {
  it("tells its name, code, state and rules, and what building it needs", async () => {
    await renderSite(<Doc id="layers">sample</Doc>);

    expect(screen.getByRole("region", { name: "Capas, anchos y tacto F-07" })).toHaveAttribute(
      "id",
      "layers",
    );
    expect(screen.getByText("F-07")).toBeVisible();
    expect(screen.getByText("Disponible")).toBeVisible();
    expect(screen.getByText(/^Tres capas/)).toBeVisible();
    expect(screen.getByRole("heading", { name: "Implementación" })).toBeVisible();
  });

  it("leaves out the notes it does not have", async () => {
    await renderSite(<Doc id="units">sample</Doc>, "en");

    expect(screen.queryByRole("heading", { name: "Implementation" })).toBeNull();
  });

  it("writes its figures as the reader's language does", async () => {
    await renderSite(<Words />, "en");

    expect(screen.getByText("€38,000")).toBeVisible();
    expect(screen.getByText("31.7%")).toBeVisible();
  });
});
