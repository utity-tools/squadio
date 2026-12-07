// @vitest-environment node
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { FLOW_STEPS, IMPORT_FILES, RAIL_STEPS, fileStatus, railStep, stepStates } from "./steps";

// The import's rail (M-02): two files, each with three steps. Importing is not a step of its own:
// a file imported has every step done.

describe("fileStatus", () => {
  it("marks the file being imported as current, and the one after it as later", () => {
    expect(fileStatus("categories", "categories", "upload", false)).toBe("current");
    expect(fileStatus("people", "categories", "review", false)).toBe("later");
  });

  it("marks a file as done once it is imported", () => {
    expect(fileStatus("categories", "categories", "import", false)).toBe("done");
  });

  it("marks the categories done before the people, or optional when they were skipped", () => {
    expect(fileStatus("categories", "people", "upload", true)).toBe("done");
    expect(fileStatus("categories", "people", "upload", false)).toBe("optional");
  });
});

describe("stepStates", () => {
  it("has three steps: file, columns and review", () => {
    expect(RAIL_STEPS).toEqual(["upload", "columns", "review"]);
  });

  it("marks the steps before the current one as done", () => {
    expect(stepStates("current", "columns")).toEqual(["done", "current", "pending"]);
  });

  it("marks every step done once the file is imported, and none for a file to come", () => {
    expect(stepStates("current", "import")).toEqual(["done", "done", "done"]);
    expect(stepStates("done", "upload")).toEqual(["done", "done", "done"]);
    expect(stepStates("later", "review")).toEqual(["pending", "pending", "pending"]);
  });

  it("never has a step done after one still to do, and one current at most", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...IMPORT_FILES),
        fc.constantFrom(...IMPORT_FILES),
        fc.constantFrom(...FLOW_STEPS),
        fc.boolean(),
        (file, kind, step, previousDone) => {
          const status = fileStatus(file, kind, step, previousDone);
          const states = stepStates(status, step);
          expect(states.filter((state) => state === "current").length).toBeLessThanOrEqual(1);
          const firstOpen = states.findIndex((state) => state !== "done");
          if (firstOpen >= 0) {
            expect(states.slice(firstOpen).every((state) => state !== "done")).toBe(true);
          }
        },
      ),
    );
  });

  it("has one file current at most", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...IMPORT_FILES),
        fc.constantFrom(...FLOW_STEPS),
        fc.boolean(),
        (kind, step, previousDone) => {
          const current = IMPORT_FILES.filter(
            (file) => fileStatus(file, kind, step, previousDone) === "current",
          );
          expect(current.length).toBeLessThanOrEqual(1);
        },
      ),
    );
  });
});

describe("railStep", () => {
  it("says the current step as its number out of three, for the phone's line", () => {
    expect(railStep("upload")).toEqual({ step: "upload", number: 1, total: 3 });
    expect(railStep("review")).toEqual({ step: "review", number: 3, total: 3 });
  });

  it("says nothing once the file is imported", () => {
    expect(railStep("import")).toBeNull();
  });
});
