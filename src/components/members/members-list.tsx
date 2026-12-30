"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";

import { DecisionDialog } from "@/components/decisions/decision-dialog";
import { StaysAndChanges } from "@/components/decisions/stays-and-changes";
import { Button } from "@/components/ui/button";
import { SettingsList, SettingsRow, SettingsSection } from "@/components/ui/settings";
import type { MemberRole, MemberRow } from "@/db/members";
import { answered } from "@/lib/actions/answered";

/** Why changing a role or removing a member did not happen; the row or the window says so. */
export type ManageFormState = { error: "signed-out" | "not-owner" | "not-found" | "failed" | null };

/** The form sends the membership's id and the role it gets. */
export type ChangeRoleAction = (
  previous: ManageFormState,
  form: FormData,
) => Promise<ManageFormState>;

/** The form sends the membership's id. */
export type RemoveMemberAction = (
  previous: ManageFormState,
  form: FormData,
) => Promise<ManageFormState>;

type Manage = { changeRole: ChangeRoleAction; remove: RemoveMemberAction };

const INITIAL: ManageFormState = { error: null };
const FAILED: ManageFormState = { error: "failed" };

/** The role a member or a viewer can be given instead of their own. */
const OTHER_ROLE = { member: "viewer", viewer: "member" } as const;

type MembersListProps = {
  members: MemberRow[];
  /** The owner's actions; without them the list only reads (ADR 0015). */
  manage?: Manage;
};

/**
 * The organization's members with their roles (ADR 0015). Emails show only where the page was
 * given them, which it is for the owner alone; so are the owner's controls, on every row but the
 * owner's: the other role and removal, each behind a confirmation (D-09, D-10).
 */
export function MembersList({ members, manage }: MembersListProps) {
  const t = useTranslations("Members");
  const heading = useRef<HTMLHeadingElement>(null);
  // What the last change did, said by the status below.
  const [announcement, setAnnouncement] = useState("");
  // Set when a member was removed: their row leaves with the button that had the focus, so the
  // list's heading takes it and the keyboard keeps its place.
  const [removals, setRemovals] = useState(0);

  useEffect(() => {
    if (removals > 0) heading.current?.focus();
  }, [removals]);

  return (
    <SettingsSection
      title={t("membersHeading")}
      headingRef={heading}
      note={
        manage && (
          <span role="status" className="sr-only">
            {announcement}
          </span>
        )
      }
    >
      <SettingsList>
        {members.map((member) =>
          manage && member.role !== "owner" ? (
            <ManagedRow
              key={member.id}
              member={{ ...member, role: member.role }}
              manage={manage}
              onChanged={(role) =>
                setAnnouncement(
                  t("manage.changed", { name: member.name, role: t(`roles.${role}`) }),
                )
              }
              onRemoved={() => {
                setAnnouncement(t("manage.removed", { name: member.name }));
                setRemovals((count) => count + 1);
              }}
            />
          ) : (
            <MemberSettingsRow key={member.id} member={member} />
          ),
        )}
      </SettingsList>
    </SettingsSection>
  );
}

type MemberSettingsRowProps = {
  member: MemberRow;
  controls?: ReactNode;
};

/** Who they are at the start; their role, and the owner's controls, at the end. */
function MemberSettingsRow({ member, controls }: MemberSettingsRowProps) {
  const t = useTranslations("Members");
  return (
    <SettingsRow
      as="li"
      title={
        <>
          {member.name}
          {member.you && <span className="font-normal text-muted-foreground"> ({t("you")})</span>}
        </>
      }
      description={member.email}
    >
      <span className="text-body">{t(`roles.${member.role}`)}</span>
      {controls}
    </SettingsRow>
  );
}

type ManagedRowProps = {
  member: MemberRow & { role: Exclude<MemberRole, "owner"> };
  manage: Manage;
  onChanged: (role: MemberRole) => void;
  onRemoved: () => void;
};

/** A member's or a viewer's row, for the owner: the other role, and removing them. */
function ManagedRow({ member, manage, onChanged, onRemoved }: ManagedRowProps) {
  return (
    <MemberSettingsRow
      member={member}
      controls={
        <>
          <RoleDialog member={member} changeRole={manage.changeRole} onChanged={onChanged} />
          <RemoveDialog member={member} remove={manage.remove} onRemoved={onRemoved} />
        </>
      }
    />
  );
}

type Refused = { error: NonNullable<ManageFormState["error"]>; attempt: number };

/**
 * One of the owner's decisions on a member, sent on confirmation (D-09, D-10). A refusal is read
 * in the dialog, which stays open; `onDone` runs once the action answers without an error.
 */
function useManageDecision(action: ChangeRoleAction | RemoveMemberAction, onDone: () => void) {
  const [open, setOpen] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);
  const [busy, startTransition] = useTransition();
  const send = (fields: Record<string, string>) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    startTransition(async () => {
      const next = await answered(action, () => FAILED)(INITIAL, form);
      if (next.error === null) {
        setOpen(false);
        onDone();
      } else {
        const error = next.error;
        setRefused((last) => ({ error, attempt: (last?.attempt ?? 0) + 1 }));
      }
    });
  };
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) setRefused(null);
  };
  return { open, onOpenChange, busy, refused, send };
}

/** What the role a member is given lets them do: the money and editing go together. */
const ROLE_EFFECTS = {
  viewer: [
    ["loses", "money"],
    ["loses", "editing"],
    ["keeps", "reading"],
  ],
  member: [
    ["gains", "money"],
    ["gains", "editing"],
  ],
} as const;

type RoleDialogProps = {
  member: MemberRow & { role: Exclude<MemberRole, "owner"> };
  changeRole: ChangeRoleAction;
  onChanged: (role: MemberRole) => void;
};

/**
 * D-09: the role decides who sees costs and margins, so it is confirmed, and the dialog says what
 * the person gains, loses and keeps.
 */
function RoleDialog({ member, changeRole, onChanged }: RoleDialogProps) {
  const t = useTranslations("Members");
  const target = OTHER_ROLE[member.role];
  const label = target === "viewer" ? "makeViewer" : "makeMember";
  const decision = useManageDecision(changeRole, () => onChanged(target));

  return (
    <DecisionDialog
      open={decision.open}
      onOpenChange={decision.onOpenChange}
      busy={decision.busy}
      trigger={
        <Button
          variant="outline"
          size="sm"
          aria-label={t(`manage.${label}Label`, { name: member.name })}
        >
          {t(`manage.${label}`)}
        </Button>
      }
      title={t(`manage.${label}Title`, { name: member.name })}
      description={t("manage.changeDescription")}
      refusal={
        decision.refused && {
          title: t("manage.changeRefused"),
          message: t(`manageErrors.${decision.refused.error}`),
          attempt: decision.refused.attempt,
        }
      }
      confirm={{
        label: t(`manage.${label}`),
        busyLabel: t("manage.changing"),
        ready: true,
        onConfirm: () => decision.send({ memberId: member.id, role: target }),
      }}
      cancelLabel={t("manage.cancel")}
      closeLabel={t("manage.close")}
    >
      <StaysAndChanges
        rows={ROLE_EFFECTS[target].map(([kind, what]) => [kind, t(`manage.effects.${what}`)])}
      />
    </DecisionDialog>
  );
}

type RemoveDialogProps = {
  member: MemberRow;
  remove: RemoveMemberAction;
  onRemoved: () => void;
};

/**
 * D-10: removing a member from a neutral button; the red comes with the confirmation, which says
 * what goes and what stays and starts on Cancel (ADR 0012).
 */
export function RemoveDialog({ member, remove, onRemoved }: RemoveDialogProps) {
  const t = useTranslations("Members");
  // Once removed, the dialog closes without taking the focus back to a button that is leaving.
  const removed = useRef(false);
  const decision = useManageDecision(remove, () => {
    removed.current = true;
    onRemoved();
  });

  return (
    <DecisionDialog
      danger
      open={decision.open}
      onOpenChange={decision.onOpenChange}
      busy={decision.busy}
      trigger={
        <Button
          variant="outline"
          size="sm"
          aria-label={t("manage.removeLabel", { name: member.name })}
        >
          {t("manage.remove")}
        </Button>
      }
      title={t("manage.removeTitle", { name: member.name })}
      description={t("manage.removeDescription")}
      refusal={
        decision.refused && {
          title: t("manage.removeRefused"),
          message: t(`manageErrors.${decision.refused.error}`),
          attempt: decision.refused.attempt,
        }
      }
      confirm={{
        label: t("manage.confirmRemove"),
        busyLabel: t("manage.removing"),
        ready: true,
        onConfirm: () => decision.send({ memberId: member.id }),
      }}
      cancelLabel={t("manage.cancel")}
      closeLabel={t("manage.close")}
      onCloseAutoFocus={(event) => {
        if (removed.current) event.preventDefault();
      }}
    >
      <StaysAndChanges
        rows={[
          ["loses", t("manage.removeEffects.access")],
          ["keeps", t("manage.removeEffects.account")],
          ["keeps", t("manage.removeEffects.history")],
        ]}
      />
    </DecisionDialog>
  );
}
