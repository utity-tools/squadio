import type { OrganizationCounts } from "@/db/organization-counts";

// The design system's D-11: the rows of the window that deletes the organization, from its counts.
// What it does not have is left out; without counts, it says that everything goes, with no figures.

export type DeleteRow = {
  kind: "deletes" | "keeps";
  /** The message under Organization.delete.organization.rows. */
  key: "work" | "staff" | "members" | "empty" | "everything" | "keeps";
  values: Record<string, number>;
};

const KEEPS: DeleteRow = { kind: "keeps", key: "keeps", values: {} };

export function deleteRows(counts: OrganizationCounts | null): DeleteRow[] {
  if (counts === null) return [{ kind: "deletes", key: "everything", values: {} }, KEEPS];
  const { projects, scenarios, people, categories, otherMembers } = counts;
  const rows: DeleteRow[] = [];
  // A scenario belongs to a project, so without projects there is none.
  if (projects > 0) rows.push({ kind: "deletes", key: "work", values: { projects, scenarios } });
  if (people + categories > 0) {
    rows.push({ kind: "deletes", key: "staff", values: { people, categories } });
  }
  if (otherMembers > 0) {
    rows.push({ kind: "deletes", key: "members", values: { count: otherMembers } });
  }
  if (rows.length === 0) rows.push({ kind: "deletes", key: "empty", values: {} });
  return [...rows, KEEPS];
}
