"use client";

import { GitBranchIcon, PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { ActionsMenu } from "@/components/ui/actions-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";

import { ProposeAlternative, type ProposeAlternativeProps } from "./propose-alternative";

export type RevisionActionsProps = {
  number: number;
  /** The scenario's page, with the query to keep. */
  scenarioHref: string;
  /** What «Proponer alternativa» needs; none for whoever cannot propose one. */
  proposal?: ProposeAlternativeProps;
};

/**
 * The revision's secondary actions, «Abrir el escenario» and «Proponer alternativa», in the bar's ⋯
 * menu at every width, as the scenario's are (ADR 0019, rule 4). The proposal's dialog gives the
 * focus back to ⋯.
 */
export function RevisionActions({ number, scenarioHref, proposal }: RevisionActionsProps) {
  const t = useTranslations("RevisionPage");
  const tProposal = useTranslations("ProposeAlternative");
  const [proposing, setProposing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <>
      <ActionsMenu label={t("actions", { number })} triggerRef={trigger}>
        <DropdownMenuItem asChild>
          <Link href={scenarioHref}>
            <PencilIcon aria-hidden />
            {t("openScenario")}
          </Link>
        </DropdownMenuItem>
        {proposal && (
          <DropdownMenuItem onSelect={() => setProposing(true)}>
            <GitBranchIcon aria-hidden />
            {tProposal("button")}
          </DropdownMenuItem>
        )}
      </ActionsMenu>
      {proposal && (
        <ProposeAlternative
          {...proposal}
          open={proposing}
          onOpenChange={setProposing}
          onCloseAutoFocus={() => trigger.current?.focus()}
        />
      )}
    </>
  );
}
