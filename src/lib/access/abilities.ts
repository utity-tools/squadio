import type { Capabilities } from "@/lib/membership/capabilities";

/** What the page's context allows: its rate access, and whether its transactions are read only. */
export type PageContext = { rateAccess: boolean; readOnly?: boolean | undefined };

/** What a page offers. Every Server Action checks again: this only decides what is shown. */
export type Abilities = {
  /** Edits the team: anyone but a viewer (ADR 0015). */
  edit: boolean;
  /** Changes the organization's own data, such as a project: a member who edits (ADR 0012). */
  change: boolean;
  /** Writes money the organization keeps: creates projects, writes people (ADR 0005). */
  writeMoney: boolean;
  /** Proposes an alternative, which copies money: rate access and a page that edits. */
  propose: boolean;
  /** Chooses a scenario or a revision: as proposing, and a member's role must choose. */
  choose: boolean;
};

/**
 * What a page offers, from its context and the capabilities of the member it acts for: null when
 * it reads a visitor's copy or the demo, which nobody signs in to.
 */
export function abilitiesOf(context: PageContext, member: Capabilities | null): Abilities {
  const edit = context.readOnly !== true;
  const change = member !== null && edit;
  const propose = context.rateAccess && edit;
  return {
    edit,
    change,
    writeMoney: change && context.rateAccess,
    propose,
    choose: propose && (member?.choose ?? true),
  };
}
