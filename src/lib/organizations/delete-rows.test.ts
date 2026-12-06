import { describe, expect, it } from "vitest";

import { deleteRows } from "./delete-rows";

const NONE = { projects: 0, scenarios: 0, people: 0, categories: 0, otherMembers: 0 };

describe("deleteRows", () => {
  it("says what goes and what stays, with the organization's counts", () => {
    expect(
      deleteRows({ projects: 4, scenarios: 9, people: 14, categories: 3, otherMembers: 2 }),
    ).toEqual([
      { kind: "deletes", key: "work", values: { projects: 4, scenarios: 9 } },
      { kind: "deletes", key: "staff", values: { people: 14, categories: 3 } },
      { kind: "deletes", key: "members", values: { count: 2 } },
      { kind: "keeps", key: "keeps", values: {} },
    ]);
  });

  it("leaves out what the organization does not have", () => {
    expect(deleteRows({ ...NONE, categories: 3 })).toEqual([
      { kind: "deletes", key: "staff", values: { people: 0, categories: 3 } },
      { kind: "keeps", key: "keeps", values: {} },
    ]);
  });

  it("says the organization is empty when it has nothing", () => {
    expect(deleteRows(NONE)).toEqual([
      { kind: "deletes", key: "empty", values: {} },
      { kind: "keeps", key: "keeps", values: {} },
    ]);
  });

  it("says everything goes, without figures, when the counts could not be read", () => {
    expect(deleteRows(null)).toEqual([
      { kind: "deletes", key: "everything", values: {} },
      { kind: "keeps", key: "keeps", values: {} },
    ]);
  });
});
