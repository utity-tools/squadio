// @vitest-environment node
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { FILE_STEPS, FLOW_STEPS, IMPORT_FILES, fileStatus, stepStates } from "./steps";

// The import's progress (M-02): two files, the one under way with its three steps. Importing is not
// a step of its own: a file imported has none left.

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
  it("has three steps, those before the current one done", () => {
    expect(FILE_STEPS).toEqual(["upload", "columns", "review"]);
    expect(stepStates("upload")).toEqual(["current", "pending", "pending"]);
    expect(stepStates("columns")).toEqual(["done", "current", "pending"]);
    expect(stepStates("review")).toEqual(["done", "done", "current"]);
  });
});

describe("the two files", () => {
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
