import { describe, expect, it } from "vitest";

import { capabilitiesFor } from "@/lib/membership/capabilities";

import { abilitiesOf } from "./abilities";

const owner = capabilitiesFor("owner");
const member = capabilitiesFor("member");
const viewer = capabilitiesFor("viewer");
const noChoice = member && { ...member, choose: false };

describe("abilitiesOf", () => {
  it("lets a member who edits do everything", () => {
    expect(abilitiesOf({ rateAccess: true, readOnly: false }, member)).toEqual({
      edit: true,
      change: true,
      writeMoney: true,
      propose: true,
      choose: true,
    });
    expect(abilitiesOf({ rateAccess: true, readOnly: false }, owner)).toEqual(
      abilitiesOf({ rateAccess: true, readOnly: false }, member),
    );
  });

  it("lets a viewer do nothing", () => {
    expect(abilitiesOf({ rateAccess: false, readOnly: true }, viewer)).toEqual({
      edit: false,
      change: false,
      writeMoney: false,
      propose: false,
      choose: false,
    });
  });

  it("lets a visitor edit, propose and choose, but not change the organization's data", () => {
    expect(abilitiesOf({ rateAccess: true }, null)).toEqual({
      edit: true,
      change: false,
      writeMoney: false,
      propose: true,
      choose: true,
    });
  });

  it("takes away whatever needs money without rate access", () => {
    expect(abilitiesOf({ rateAccess: false, readOnly: false }, member)).toEqual({
      edit: true,
      change: true,
      writeMoney: false,
      propose: false,
      choose: false,
    });
  });

  it("lets a member choose only when their role chooses", () => {
    expect(abilitiesOf({ rateAccess: true, readOnly: false }, noChoice)).toMatchObject({
      propose: true,
      choose: false,
    });
  });

  it("reads a context with no readOnly as one that edits", () => {
    expect(abilitiesOf({ rateAccess: true }, member).edit).toBe(true);
    expect(abilitiesOf({ rateAccess: true, readOnly: true }, member).edit).toBe(false);
  });
});
